#!/bin/sh
# Yukino Wrapped installer — https://github.com/heratxd/yukinowrapped
# Usage: curl -fsSL https://raw.githubusercontent.com/heratxd/yukinowrapped/main/install.sh | sh
# Env: TARGET_DIR (default /var/www/yukino-wrapped), DOMAIN (default wrapped.yukino.my),
#      INSTALL_CADDY=1 — append Caddy block + validate/reload, CADDYFILE (default /etc/caddy/Caddyfile)
set -eu

TARGET_DIR="${TARGET_DIR:-/var/www/yukino-wrapped}"
DOMAIN="${DOMAIN:-wrapped.yukino.my}"
TARBALL_URL="${TARBALL_URL:-https://github.com/heratxd/yukinowrapped/archive/refs/heads/main.tar.gz}"
CADDYFILE="${CADDYFILE:-/etc/caddy/Caddyfile}"

echo "Installing Yukino Wrapped -> $TARGET_DIR (domain: $DOMAIN)"
command -v curl >/dev/null 2>&1 || { echo "error: curl is required" >&2; exit 1; }
command -v tar >/dev/null 2>&1 || { echo "error: tar is required" >&2; exit 1; }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/yukino-wrapped.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT INT TERM

curl -fsSL "$TARBALL_URL" -o "$TMP/repo.tar.gz"
mkdir -p "$TMP/x"
tar -xzf "$TMP/repo.tar.gz" -C "$TMP/x"
SRC="$(find "$TMP/x" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
[ -n "$SRC" ] && [ -f "$SRC/index.html" ] || { echo "error: unexpected archive layout" >&2; exit 1; }

MANIFEST="$SRC/deploy/install-files.txt"
[ -f "$MANIFEST" ] || { echo "error: missing install manifest" >&2; exit 1; }
while IFS= read -r f; do
  case "$f" in ''|/*|*..*|*[!A-Za-z0-9_./-]*) echo "error: invalid asset path" >&2; exit 1 ;; esac
  [ -f "$SRC/$f" ] || { echo "error: missing asset: $f" >&2; exit 1; }
done < "$MANIFEST"
while IFS= read -r f; do
  dst="$TARGET_DIR/$f"
  mkdir -p "$(dirname "$dst")"
  cp "$SRC/$f" "$dst"
done < "$MANIFEST"
echo "Front installed to $TARGET_DIR"

if [ "${INSTALL_CADDY:-0}" = "1" ]; then
  if [ -f "$CADDYFILE" ] && ! grep -q "^${DOMAIN} {" "$CADDYFILE"; then
    sed -e "s/wrapped\.yukino\.my/$DOMAIN/g" \
        -e "s|root \* /var/www/yukino-wrapped|root * $TARGET_DIR|" \
        "$SRC/deploy/Caddyfile.wrapped.snippet" >> "$CADDYFILE"
    echo "Caddy block for $DOMAIN appended to $CADDYFILE"
    if command -v caddy >/dev/null 2>&1; then
      if caddy validate --config "$CADDYFILE"; then
        if command -v systemctl >/dev/null 2>&1; then
          systemctl reload caddy && echo "Caddy validated and reloaded" \
            || echo "warning: systemctl reload failed — reload Caddy manually" >&2
        else
          echo "Caddy validated. Reload Caddy manually to apply (no systemctl here)."
        fi
      else
        echo "warning: caddy validate failed — check $CADDYFILE" >&2
      fi
    fi
  else
    echo "Caddy block not added (no $CADDYFILE or domain already present)"
  fi
fi

cat <<EOF

Done. Serve $TARGET_DIR at https://$DOMAIN
Next step if you have not yet: add the block from deploy/Caddyfile.wrapped.snippet
to your Caddyfile, or re-run with INSTALL_CADDY=1 to append it automatically.
EOF
