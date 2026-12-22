#!/usr/bin/env bash
# Builds the shop the suite runs against, in a DDEV project of type php (nginx-fpm, no database container of DDEV's):
#
#   https://<project>.ddev.site         the open-source storefront (Next.js), built from its source at a pinned commit
#   https://<project>-admin.ddev.site   the back end from its official image (REST APIs, admin dashboard at /dashboard)
#
# Both through the web container's nginx (site/ddev/nginx-site.conf); the database (PostgreSQL) is a service of the
# project too (site/ddev/docker-compose.shop.yaml). Each container is capped at MEMORY_LIMIT.
#
# What the build puts in the shop (the suite reads it and leaves it as it found it):
#   the store, its countries, zones, shipping and tax from the back end's own seed, and its sample catalogue (products,
#   categories, customers, orders, payment methods); the payment method "Check" (no card, no payment provider) offered
#   on the storefront too, so a guest can pay with it; a publishable API key for the storefront.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME        the DDEV project name                            (default spreecommercesteps)
#   SITE_DIR            the project folder                               (default a new temporary folder)
#   APP_VERSION         the release of the back end's image              (default 6.1.1)
#   STOREFRONT_COMMIT   the commit of the storefront's source            (default the one this pack was tested on)
#   DB_IMAGE            the database image                               (default postgres:18-alpine, the vendor's own)
#   NODE_IMAGE          the image the storefront is built and run in     (default node:26-alpine, its Dockerfile's)
#   ACCOUNT_PASSWORD    the password of the accounts below               (default the workspace's shared test password)
#   MEMORY_LIMIT        the memory cap of each container                 (default 1g)
#   BUILD_MEMORY_LIMIT  the memory cap of the one container that builds the storefront and ends (default 5g;
#                       the build of the storefront uses about that much)
#   START_LOCK          a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#   ACCOUNTS_ONLY       1: build nothing; write the accounts below again
#   COUNTS_ONLY         1: build nothing; print what the shop holds (admins, customers, products, variants, orders by
#                       state, carts, addresses, payments, payment methods, API keys)
#
# The accounts are configuration: this script makes them and cucumber.js names them; the features never create or
# delete one.
#   administrator  administrator@example.com  the store's admin (the dashboard)
#
# Only the open-source shop is used: no payment provider, no vendor account, update checks and usage data off.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-spreecommercesteps}"
APP_VERSION="${APP_VERSION:-6.1.1}"
STOREFRONT_REPO="https://github.com/spree/storefront.git"
STOREFRONT_COMMIT="${STOREFRONT_COMMIT:-7b4ed525a999c329b5b4e4e37641000fdd3ba850}"
DB_IMAGE="${DB_IMAGE:-postgres:18-alpine}"
NODE_IMAGE="${NODE_IMAGE:-node:26-alpine}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
BUILD_MEMORY_LIMIT="${BUILD_MEMORY_LIMIT:-5g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
DEFAULT_PASSWORD='dD.123123ddd'
SITE_URL="https://${PROJECT_NAME}.ddev.site"
ADMIN_URL="https://${PROJECT_NAME}-admin.ddev.site"
APP_CONTAINER="ddev-${PROJECT_NAME}-spree"
STOREFRONT_CONTAINER="ddev-${PROJECT_NAME}-storefront"

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A Ruby script run in the back end with the app loaded, read from stdin (a password in it never goes on a command
# line). The password comes from the settings of this script.
app_ruby() {
  local body="$1"
  {
    printf 'password = %s\n' "$(P="${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}" python3 -c 'import json,os; print(json.dumps(os.environ["P"]))')"
    printf '%s\n' "$body"
  } | docker exec -i -w /rails "$APP_CONTAINER" bin/rails runner - 2> >(grep -v -E 'warning:|^\s*$' >&2)
}

wait_for_app() {
  local i
  for i in $(seq 1 120); do
    if docker exec "$APP_CONTAINER" curl -fsS -o /dev/null --max-time 5 http://localhost:3000/up > /dev/null 2>&1; then return 0; fi
    sleep 3
  done
  echo "The back end did not answer at http://spree:3000/up; the last lines of its log:" >&2
  docker logs --tail 60 "$APP_CONTAINER" >&2 || true
  return 1
}

wait_for_storefront() {
  local i
  for i in $(seq 1 120); do
    if [ "$(curl -ks -o /dev/null -w '%{http_code}' --max-time 20 "$SITE_URL/")" -lt 500 ] 2> /dev/null \
      && [ "$(curl -ks -o /dev/null -w '%{http_code}' --max-time 20 "$SITE_URL/")" != 000 ]; then return 0; fi
    sleep 3
  done
  echo "The storefront did not answer at $SITE_URL; the last lines of its log:" >&2
  docker logs --tail 60 "$STOREFRONT_CONTAINER" >&2 || true
  return 1
}

# The accounts (see the header). An account that is there already gets its password and its admin role back.
write_accounts() {
  app_ruby '
store = Spree::Store.default
[["administrator", "administrator@example.com"]].each do |name, email|
  user = Spree.admin_user_class.find_or_initialize_by(email: email)
  user.password = password
  user.password_confirmation = password
  user.first_name = name.capitalize if user.respond_to?(:first_name=)
  user.save!
  role = Spree::Role.find_or_create_by!(name: "admin")
  user.spree_roles << role unless user.spree_roles.include?(role)
  puts "  #{name}: #{email}, admin of the store (id #{user.id})"
end
'
}

# What the shop holds that a run must leave as it found it. Products a scenario deletes stay in the database as
# deleted, and the orders a guest of the suite places (an address "webship-test-...@example.com") stay, as a shop keeps
# every order: both are left out here and counted apart.
print_counts() {
  app_ruby '
suite = Spree::Order.where("email LIKE ?", "webship-test-%")
puts "admins: #{Spree.admin_user_class.count}"
puts "customers: #{Spree.user_class.count}"
puts "products: #{Spree::Product.count}"
puts "products named webship-test: #{Spree::Product.where("name LIKE ?", "webship-test%").count}"
puts "variants: #{Spree::Variant.count}"
Spree::Order.where.not(id: suite.select(:id)).group(:status).count.sort.each { |status, n| puts "orders #{status}: #{n}" }
puts "payment methods: #{Spree::PaymentMethod.count}"
' | grep -v '^\[Spree'
}

if [ "${COUNTS_ONLY:-}" = 1 ]; then
  print_counts
  exit 0
fi
if [ "${ACCOUNTS_ONLY:-}" = 1 ]; then
  write_accounts
  exit 0
fi

# The project.
if [ ! -f .ddev/config.yaml ]; then
  ddev config --project-type=php --docroot=. --project-name="$PROJECT_NAME" --omit-containers=db \
    --additional-hostnames="${PROJECT_NAME}-admin" --webserver-type=nginx-fpm --nodejs-version=24 < /dev/null
fi
mkdir -p .ddev/nginx_full
sed -e "s#@APP_IMAGE@#ghcr.io/spree/spree:${APP_VERSION}#" -e "s#@DB_IMAGE@#${DB_IMAGE}#" \
  -e "s#@NODE_IMAGE@#${NODE_IMAGE}#" -e "s#@MEMORY_LIMIT@#${MEMORY_LIMIT}#" \
  "$REPO_DIR/site/ddev/docker-compose.shop.yaml" > .ddev/docker-compose.shop.yaml
cp "$REPO_DIR/site/ddev/nginx-site.conf" .ddev/nginx_full/nginx-site.conf

# The back end's secret keys (sessions and tokens, and the encryption of the secrets it stores), made once, in a file only its owner reads. The first admin is made by the seed from
# ADMIN_EMAIL and ADMIN_PASSWORD (write_accounts sets it again after).
if [ ! -f .ddev/.env.shop ]; then
  umask 077
  {
    printf 'SECRET_KEY_BASE=%s\n' "$(openssl rand -hex 64)"
    printf 'JWT_SECRET_KEY=%s\n' "$(openssl rand -hex 64)"
    printf 'ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY=%s\n' "$(openssl rand -hex 32)"
    printf 'ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY=%s\n' "$(openssl rand -hex 32)"
    printf 'ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT=%s\n' "$(openssl rand -hex 32)"
    printf 'ADMIN_EMAIL=%s\n' 'administrator@example.com'
    printf 'ADMIN_PASSWORD=%s\n' "${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}"
  } > .ddev/.env.shop
  umask 022
fi

# The storefront's source, at the pinned commit.
if [ ! -d storefront/.git ]; then
  git clone -q "$STOREFRONT_REPO" storefront
fi
git -C storefront fetch -q origin "$STOREFRONT_COMMIT" 2> /dev/null || true
git -C storefront checkout -q "$STOREFRONT_COMMIT"
mkdir -p storefront/.home

# A project that runs already (a build run again) is not started again: a start changes the router of the machine.
if [ "$(docker inspect -f '{{.State.Running}}' "ddev-${PROJECT_NAME}-web" 2> /dev/null)" != true ] \
  || [ "$(docker inspect -f '{{.State.Running}}' "$APP_CONTAINER" 2> /dev/null)" != true ]; then
  if [ -n "${START_LOCK:-}" ]; then
    flock -x "$START_LOCK" ddev start -y < /dev/null
  else
    ddev start -y < /dev/null
  fi
fi

wait_for_app
echo "Seeding the store and loading its sample catalogue"
docker exec -w /rails -e CI=1 "$APP_CONTAINER" spree seed < /dev/null > /dev/null
if [ "$(app_ruby 'print Spree::Product.count' | tail -n 1)" = 0 ]; then
  docker exec -w /rails "$APP_CONTAINER" bin/rails spree:load_sample_data < /dev/null > /dev/null
fi
write_accounts

# The sample data's payment method "Check" (no card, no provider) offered on the storefront too, so a guest can pay
# with it at checkout; and the storefront's publishable API key.
app_ruby '
check = Spree::PaymentMethod::Check.find_by!(name: "Check")
check.update!(display_on: "both", storefront_visible: true, active: true)
puts "  payment method: Check, offered on the storefront"
'
if [ ! -s storefront/.spree-key.env ]; then
  KEY="$(app_ruby '
store = Spree::Store.default
key = Spree::ApiKey.where(name: "Storefront", key_type: "publishable").first || Spree::ApiKey.create!(name: "Storefront", key_type: "publishable", store: store, server_side: true)
print key.token
' | tail -n 1)"
  umask 077
  printf 'SPREE_PUBLISHABLE_KEY=%s\n' "$KEY" > storefront/.spree-key.env
  umask 022
fi

# The storefront: built once (the build reads the store from the back end), in a container of its own on the
# project's network, from the same image and folder as the "storefront" service. The build of the storefront needs
# more than MEMORY_LIMIT: this one container, which ends with the build, has BUILD_MEMORY_LIMIT; the services keep
# MEMORY_LIMIT.
if [ ! -f storefront/.next/standalone/.built ]; then
  echo "Building the storefront (a few minutes)"
  PNPM_VERSION="$(sed -n 's/.*"packageManager": "pnpm@\([^+"]*\).*/\1/p' storefront/package.json)"
  docker run --rm --name "ddev-${PROJECT_NAME}-storefront-build" --memory "$BUILD_MEMORY_LIMIT" --memory-swap "$BUILD_MEMORY_LIMIT" \
    --network "ddev-${PROJECT_NAME}_default" --user "$(id -u):$(id -g)" -v "$SITE_DIR/storefront:/app" -w /app \
    -e HOME=/app/.home -e NEXT_TELEMETRY_DISABLED=1 -e DO_NOT_TRACK=1 -e NODE_ENV=production \
    -e SPREE_API_URL=http://spree:3000 -e SPREE_IMAGES_URL="$ADMIN_URL" -e NEXT_PUBLIC_DEFAULT_COUNTRY=us \
    -e NEXT_PUBLIC_DEFAULT_LOCALE=en -e NEXT_PUBLIC_SITE_URL="$SITE_URL" -e VERCEL_ANALYTICS=false \
    "$NODE_IMAGE" sh -c "set -e; set -a; . ./.spree-key.env; set +a; \
      npx --yes pnpm@${PNPM_VERSION} install --frozen-lockfile --prod=false; \
      npx --yes pnpm@${PNPM_VERSION} run build; \
      cp -r public .next/standalone/; mkdir -p .next/standalone/.next; cp -r .next/static .next/standalone/.next/; touch .next/standalone/.built" < /dev/null
fi
wait_for_storefront

echo "The shop: $SITE_URL (storefront), $ADMIN_URL/dashboard (admin)"
print_counts
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
