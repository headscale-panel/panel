#!/usr/bin/env bash
# Shared environment, profile, and adapted-commit helpers.

[[ -n "${_SHELL_LIB_ENV_LOADED:-}" ]] && return 0
readonly _SHELL_LIB_ENV_LOADED=1

_ENV_LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=constants.sh
source "${_ENV_LIB_DIR}/constants.sh"
# shellcheck source=log.sh
source "${_ENV_LIB_DIR}/log.sh"

load_dev_env() {
    if [[ ! -f "${DOCKER_ENV_FILE}" ]]; then
        cp "${DOCKER_ENV_EXAMPLE_FILE}" "${DOCKER_ENV_FILE}"
        log_info "created ${DOCKER_ENV_FILE} from .env.example"
    fi
    set -a
    # shellcheck disable=SC1090
    source "${DOCKER_ENV_FILE}"
    set +a
    export DEV_UID_GID="${DEV_UID_GID:-$(id -u):$(id -g)}"
    mkdir -p "${STATE_DIR}"
}

ensure_dev_data_ownership() {
    [[ -d "${DEV_DATA_DIR}" ]] || return 0
    local uid gid foreign
    uid="$(id -u)"
    gid="$(id -g)"
    foreign="$(find "${DEV_DATA_DIR}" \( ! -user "${uid}" -o ! -group "${gid}" \) -print -quit 2>/dev/null || true)"
    if [[ -n "${foreign}" ]] || ! find "${DEV_DATA_DIR}" -maxdepth 4 >/dev/null 2>&1; then
        log_info "fixing ${DEV_DATA_DIR} ownership to ${uid}:${gid}"
        docker run --rm -v "${DEV_DATA_DIR}:/dev-data" "${HS_ALPINE_BASE_IMAGE}" chown -R "${uid}:${gid}" /dev-data
    fi
}

read_adapted_commit() {
    [[ -f "${HS_BASELINE_FILE}" ]] || die "missing ${HS_BASELINE_FILE}"
    local commit
    commit="$(tr -d '[:space:]' <"${HS_BASELINE_FILE}")"
    [[ -n "${commit}" ]] || die "baseline commit is empty in ${HS_BASELINE_FILE}"
    printf '%s' "${commit}"
}

short_commit() {
    local commit="$1"
    printf '%s' "${commit:0:${COMMIT_SHORT_LEN}}"
}

adapted_image_tag() {
    local commit="$1"
    printf '%s:%s' "${HS_DEV_IMAGE_REPO}" "$(short_commit "${commit}")"
}

apply_dev_profile() {
    export PROFILE="${PROFILE:-${DEFAULT_DEV_PROFILE}}"
    export DEV_DATA_DIR
    export HEADSCALE_IMAGE="${HEADSCALE_IMAGE_RELEASE:-${DEFAULT_HEADSCALE_RELEASE_IMAGE}}"
}

headscale_base_url() {
    printf 'http://localhost:%s' "${HEADSCALE_HTTP_PORT:-${DEFAULT_HEADSCALE_HTTP_PORT}}"
}

panel_base_url() {
    printf 'http://localhost:%s' "${PANEL_HTTP_PORT:-${DEFAULT_PANEL_HTTP_PORT}}"
}
