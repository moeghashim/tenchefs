#!/usr/bin/env bash
# scripts/move-to-vps.sh [--from <stage>] (pnpm move-to-vps): a wizard for Matt's own terminal that moves his board from
# Fly to a VPS of his own (#1267). It asks for the board's domain, the Fly app and the VPS's address, then walks
# through each stage in order: it prints the commands to run and what each check should show, and asks whether it
# did. A "no" stops it, naming the stage; `--from <stage>` starts again there. It never runs a command against Fly, the
# VPS or DNS itself: Matt runs every one. The Fly app stays up until the new board has passed its check, and the last
# stage, deleting it, asks first. Recipe: docs/verification.md ("Run it on a VPS").
set -euo pipefail

TOTAL=13
PORT=3000
BOARD_USER=cookout
STATE='~/.local/state/cookout/board'
usage="usage: pnpm move-to-vps [--from <stage>], where stage is 1 to $TOTAL"

from=1
if [ "$#" -eq 2 ] && [ "$1" = "--from" ] && [[ "$2" =~ ^[1-9][0-9]*$ ]] && [ "$2" -le "$TOTAL" ]; then
  from="$2"
elif [ "$#" -ne 0 ]; then
  echo "move-to-vps: $usage" >&2
  exit 1
fi

index=0
name=""

# ask <variable> <prompt> [default]: reads an answer into the variable; no answer and no default stops the wizard.
ask() {
  local variable="$1" prompt="$2" fallback="${3:-}" reply=""
  printf '%s ' "$prompt"
  read -r reply || true
  if [ -z "$reply" ]; then
    reply="$fallback"
  fi
  if [ -z "$reply" ]; then
    echo "move-to-vps: stopped: no answer to \"$prompt\"" >&2
    exit 1
  fi
  printf -v "$variable" '%s' "$reply"
}

# stage <name>: true when this stage runs, false when --from skips it.
stage() {
  index=$((index + 1))
  name="$1"
  if [ "$index" -lt "$from" ]; then
    return 1
  fi
  printf '\n== Stage %s/%s: %s ==\n' "$index" "$TOTAL" "$name"
}

say() { printf '%s\n' "$@"; }

# run <command>: a command for Matt to run himself, printed and never run here.
run() { printf '    $ %s\n' "$@"; }

# check <question>: a "yes" goes on; anything else stops the wizard at this stage.
check() {
  local reply=""
  printf '? %s [y/N] ' "$1"
  read -r reply || true
  if [[ ! "$reply" =~ ^[Yy] ]]; then
    printf '\n' >&2
    echo "move-to-vps: stopped at stage $index/$TOTAL ($name): the check failed." >&2
    echo "move-to-vps: fix it, then run pnpm move-to-vps --from $index. Fly is still up." >&2
    exit 1
  fi
}

say "Move the board from Fly to a VPS: $TOTAL stages." \
  "You run every command yourself; this wizard only prints them and asks how each check went." \
  "Fly stays up until the new board works, and only the last stage deletes it."
domain=""
app=""
ip=""
person=""
ask domain "The board's new domain (such as cookout.example.com):"
ask app "The Fly app [cookout]:" cookout
ask ip "The VPS's IPv4 address (make the server first, as stage 2 says, if you haven't):"
ask person "Your name on the board [matt]:" matt
url="https://$domain"
root="root@$ip"
board="$BOARD_USER@$ip"
printf '\nDomain %s, Fly app %s, VPS %s.\n' "$domain" "$app" "$ip"

if stage "Check Fly and your tools"; then
  say "You need flyctl logged in to the account that owns $app, ssh with a key of yours, and a domain whose DNS you manage."
  run "fly auth whoami" "fly status -a $app"
  check "Did fly auth whoami print your account, and fly status show $app's machine started?"
fi

if stage "Make the VPS"; then
  say "In the Hetzner Cloud console (https://console.hetzner.cloud), open your project and Add Server:" \
    "Ubuntu 24.04, the smallest shared-vCPU type, IPv4 on, your SSH key added. Create it and copy its IPv4 address." \
    "If it isn't $ip, stop here (n) and run the wizard again with the right address."
  run "ssh $root true"
  check "Is the server's address $ip, and did ssh $root true end with no error?"
fi

if stage "A user for the board"; then
  say "The board runs as its own user, $BOARD_USER, never as root. Give it your SSH key:"
  run "ssh $root 'adduser --disabled-password --gecos \"\" $BOARD_USER && install -d -m 700 -o $BOARD_USER -g $BOARD_USER /home/$BOARD_USER/.ssh && install -m 600 -o $BOARD_USER -g $BOARD_USER ~/.ssh/authorized_keys /home/$BOARD_USER/.ssh/'"
  run "ssh $board whoami"
  check "Did ssh $board whoami print $BOARD_USER?"
fi

if stage "Node"; then
  say "Install Node.js 22 from NodeSource, as root:"
  run "ssh $root 'curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs'"
  run "ssh $board node --version"
  check "Did node --version print v22 or newer?"
fi

if stage "An npm folder of the user's own"; then
  say "The board updates itself with npm, so npm installs into a folder $BOARD_USER owns, and no update needs sudo:"
  run "ssh $board 'npm config set prefix ~/.npm-global && echo \"export PATH=\\\$HOME/.npm-global/bin:\\\$PATH\" >> ~/.profile'"
  run "ssh $board 'bash -lc \"npm prefix -g\"'"
  check "Did npm prefix -g print /home/$BOARD_USER/.npm-global?"
fi

if stage "Install the CLI from the next track"; then
  run "ssh $board 'bash -lc \"npm i -g @ai-hero/cookout@next && cookout --version\"'"
  check "Did cookout --version print a version with -next- in it?"
fi

if stage "Copy the database and attachments from Fly"; then
  say "The copy is a snapshot: whatever is posted on Fly after it stays on Fly. Copy it just before you switch over." \
    "First check the attachments are on disk: fly secrets list shows no COOKOUT_ASSET_STORE on the app." \
    "Then snapshot the SQLite file while the board runs, pack it with the attachments folder, and copy it across:"
  run "fly secrets list -a $app"
  run "fly ssh console -a $app -C 'rm -f /data/move.db /data/move.tgz'"
  run "fly ssh console -a $app -C \"node -e \\\"new (require('node:sqlite').DatabaseSync)('/data/cookout.db').prepare('VACUUM INTO ?').run('/data/move.db')\\\"\""
  run "fly ssh console -a $app -C 'sh -c \"cd /data && tar -czf move.tgz move.db \$(ls -d assets 2> /dev/null)\"'"
  run "fly sftp get -a $app /data/move.tgz cookout-move.tgz"
  run "scp cookout-move.tgz $board:"
  run "ssh $board 'install -d -m 700 $STATE && tar -C $STATE -xzf cookout-move.tgz && mv $STATE/move.db $STATE/cookout.db && ls $STATE'"
  say "Keep cookout-move.tgz: it is a backup of the board. If a board service already runs on the VPS (a rerun), run" \
    "ssh $board 'bash -lc \"cookout board uninstall\"' before copying, so the copy doesn't land under a running board."
  check "Did fly secrets list show no COOKOUT_ASSET_STORE, and ls show cookout.db (and assets, if the board has attachments)?"
fi

if stage "Copy COOKOUT_SECRETS_KEY from Fly"; then
  say "The key opens the trigger tokens, header values and Webhook command secrets in the copied database." \
    "This pipes it from the Fly machine straight into the board's key file, so it never shows on screen:"
  run "fly ssh console -a $app -C 'printenv COOKOUT_SECRETS_KEY' | ssh $board 'umask 077 && cat > $STATE/secrets-key'"
  run "ssh $board 'tr -d \"[:space:]\" < $STATE/secrets-key | wc -c'"
  say "Keep a copy of the key with cookout-move.tgz, somewhere private: the database can't be opened without it."
  check "Did wc -c print 64?"
fi

if stage "Install the board as a service"; then
  say "install keeps the database and the key you copied, and starts the board on them:"
  run "ssh $board 'bash -lc \"cookout board install --track next --port $PORT --public-url $url\"'"
  run "ssh $board 'curl -fsS http://localhost:$PORT/v1/health'"
  check "Did install print the cookout-board.service it started, and the health check answer?"
fi

if stage "Caddy for HTTPS"; then
  say "Install Caddy as root by its Debian and Ubuntu steps (https://caddyserver.com/docs/install#debian-ubuntu-raspbian)," \
    "then point it at the board. It gets a certificate for $domain once DNS points here (the next stage):"
  run "ssh $root \"printf '%s {\\\\n  reverse_proxy localhost:$PORT\\\\n}\\\\n' $domain > /etc/caddy/Caddyfile && systemctl reload caddy\""
  run "ssh $root 'cat /etc/caddy/Caddyfile && systemctl is-active caddy'"
  check "Does the Caddyfile name $domain with reverse_proxy localhost:$PORT, and is caddy active?"
fi

if stage "DNS"; then
  say "At your DNS provider, add an A record for $domain pointing at $ip. Then wait until it resolves:"
  run "dig +short $domain"
  check "Did dig print $ip?"
fi

if stage "Check the new board"; then
  say "Fly is still up. Check the new board answers on HTTPS, then log in to it with a login link:"
  run "curl -fsS $url/v1/health"
  run "ssh $board 'bash -lc \"COOKOUT_SECRETS_KEY=\\\$(cat $STATE/secrets-key) cookout board login-link $person --db $STATE/cookout.db\"'"
  say "Open the loginLink it printed (it lasts 15 minutes), and look at your channels and the newest messages."
  check "Did the health check answer, and does the board at $url show your channels and the messages from Fly?"
fi

if stage "Delete the Fly app"; then
  say "Only now, with the new board checked. Before you delete it:" \
    "- point every CLI, agent and cloud worker at $url (COOKOUT_URL)," \
    "- know that Release's Deploy still deploys to $app, so it fails once the app is gone," \
    "- keep cookout-move.tgz and the key: Fly's volume goes with the app."
  check "Is the new board working, and do you want to delete the Fly app $app now?"
  say "Then delete it:"
  run "fly apps destroy $app"
  run "fly apps list"
  check "Did fly apps list stop showing $app?"
fi

printf '\nmove-to-vps: done. The board runs at %s, on the next Release track.\n' "$url"
