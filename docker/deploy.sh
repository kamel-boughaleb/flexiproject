#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT_FILES=(docker/Dockerfile docker/entrypoint.sh docker/php-overrides.ini docker/nginx.conf docker/nginx-default.conf docker/supervisord.conf)

wait_until_up() {
    local deadline=$((SECONDS + 600))

    until compose exec -T app curl -fs -o /dev/null http://127.0.0.1:8000/up 2>/dev/null; do
        if (( SECONDS > deadline )); then
            echo "==> app did not come up" >&2
            compose logs --tail 80 app >&2
            return 1
        fi
        sleep 5
    done
}

compose_setting() {
    sed -n "s/^$1=//p" "$docker_dir/.env" | tr -d '"' | head -n 1
}

environment_key() {
    {
        (cd "$app_dir" && cat "${ENVIRONMENT_FILES[@]}")
        grep -E '^(UID|GID|CONTAINER_USER)=' "$docker_dir/.env"
    } | sha256sum | cut -d' ' -f1
}

package_lock_key() {
    sha256sum "$app_dir/package-lock.json" | cut -d' ' -f1
}

main() {
    local image env_key
    docker_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    app_dir="$(dirname "$docker_dir")"
    image="$(compose_setting APP_IMAGE)"
    : "${image:?APP_IMAGE missing from $docker_dir/.env}"
    compose() { docker compose --project-directory "$docker_dir" "$@"; }

    mkdir -p "$app_dir/.deploy"
    if [ "${1:-}" != --pulled ]; then
        exec 9> "$app_dir/.deploy/lock"
        flock 9
    fi
    touch "$app_dir/.deploy/deploying"
    trap "rm -f '$app_dir/.deploy/deploying'" EXIT

    if [ "${1:-}" != --pulled ]; then
        echo "==> git pull"
        git -C "$app_dir" pull --ff-only
        exec bash "$docker_dir/deploy.sh" --pulled
    fi

    env_key="$(environment_key)"
    if [ ! -f "$app_dir/.deploy/env-image.tar" ] || [ "$(cat "$app_dir/.deploy/env-image.key" 2>/dev/null)" != "$env_key" ]; then
        echo "==> build the environment image"
        compose build app
        echo "==> export it for the backup server"
        docker save "$image" -o "$app_dir/.deploy/env-image.tar.part"
        mv -f "$app_dir/.deploy/env-image.tar.part" "$app_dir/.deploy/env-image.tar"
        echo "$env_key" > "$app_dir/.deploy/env-image.key"
    fi

    echo "==> composer install"
    compose run --rm composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader

    if [ "$(cat "$app_dir/node_modules/.package-lock.sha256" 2>/dev/null)" != "$(package_lock_key)" ]; then
        echo "==> npm ci"
        compose run --rm node ci
        package_lock_key > "$app_dir/node_modules/.package-lock.sha256"
    fi
    echo "==> build assets"
    compose run --rm node run build

    echo "==> start"
    compose up -d db
    compose up -d --no-deps --force-recreate app

    echo "==> waiting for /up"
    wait_until_up

    printf '%s %s\n' "$(git -C "$app_dir" rev-parse --short HEAD)" "$(date -Iseconds)" > "$app_dir/.deploy/deployed"
    echo "==> deployed $(git -C "$app_dir" log --oneline -1)"
}

# Bash reads a script as it runs, and `git pull` may rewrite this very file:
# parsing everything into main() first keeps the old version running until it
# re-executes the pulled one.
main "$@"; exit
