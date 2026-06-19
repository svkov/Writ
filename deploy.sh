#!/bin/bash
# Usage: ./deploy.sh [--bootstrap] <vm-id>
# Example: ./deploy.sh fhmu9277irq2s7mdku3j
#   --bootstrap  First deploy to a clean server: installs nginx/nodejs and creates config.
#                Subsequent deploys update static files, receiver service and nginx config.
#
# Requires: yc CLI authenticated (yc init). Run from project root.

set -euo pipefail

# Parse flags
BOOTSTRAP=0
POSITIONAL_ARGS=()
while [[ $# -gt 0 ]]; do
  case $1 in
    --bootstrap) BOOTSTRAP=1; shift ;;
    *) POSITIONAL_ARGS+=("$1"); shift ;;
  esac
done

VM_ID="${POSITIONAL_ARGS[0]:?Usage: ./deploy.sh [--bootstrap] <vm-id>}"
REMOTE_DIR="/var/www/automate_rpg"      # куда положим статику
SERVER_DIR="/opt/automate_rpg/server"   # receiver + append-only telemetry data
SERVICE_NAME="automate_rpg"             # для имени конфига nginx
RECEIVER_SERVICE="${SERVICE_NAME}_receiver"
RECEIVER_PORT="4001"
YC=(yc compute ssh --id "$VM_ID" --)

remote() { "${YC[@]}" "$@"; }

echo "==> VM: $VM_ID"

# ── 1. Определяем пользователя на сервере ────────────────────────────────────
REMOTE_USER=$(remote whoami)
echo "==> Remote user: $REMOTE_USER"

# ── 2. Локальная сборка проекта ──────────────────────────────────────────────
echo "==> Building project locally..."
npm ci          # или npm install, если нет lock-файла
npm run build

if [ ! -d "dist" ]; then
    echo "❌ Build failed: 'dist' directory not created"
    exit 1
fi

# ── 3. Создаём целевые директории на сервере ─────────────────────────────────
remote sudo mkdir -p "$REMOTE_DIR"
remote sudo mkdir -p "$SERVER_DIR"
remote sudo chown "$REMOTE_USER:$REMOTE_USER" "$REMOTE_DIR"
remote sudo chown "$REMOTE_USER:$REMOTE_USER" "$SERVER_DIR"

# ── 4. Копируем содержимое dist/ на сервер (через tar) ──────────────────────
echo "==> Syncing static files..."
tar czf - -C ./dist . | remote tar xzf - -C "$REMOTE_DIR"

# ── 5. Копируем receiver-сервер на VM ───────────────────────────────────────
echo "==> Syncing telemetry receiver..."
tar czf - -C ./server . | remote tar xzf - -C "$SERVER_DIR"
remote sudo chown -R "$REMOTE_USER:$REMOTE_USER" "$SERVER_DIR"

# ── 6. Настройка Node.js, systemd receiver и nginx ──────────────────────────
if [[ "$BOOTSTRAP" == "1" ]]; then
    echo "==> Bootstrapping server runtime..."
else
    echo "==> Updating server runtime..."
fi

remote bash << ENDSSH
set -euo pipefail

if ! command -v nginx >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1; then
    sudo DEBIAN_FRONTEND=noninteractive apt-get update -qq
fi
if ! command -v nginx >/dev/null 2>&1; then
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nginx
fi
if ! command -v node >/dev/null 2>&1; then
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi

NODE_BIN=\$(command -v node)

sudo tee /etc/systemd/system/${RECEIVER_SERVICE}.service > /dev/null <<EOF
[Unit]
Description=Automate RPG telemetry receiver
After=network.target

[Service]
Type=simple
User=$REMOTE_USER
WorkingDirectory=$SERVER_DIR
Environment=PORT=$RECEIVER_PORT
ExecStart=\$NODE_BIN $SERVER_DIR/receiver.mjs $RECEIVER_PORT
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable ${RECEIVER_SERVICE}
sudo systemctl restart ${RECEIVER_SERVICE}

# Создаём конфиг сайта
SITE_CONFIG="/etc/nginx/sites-available/$SERVICE_NAME"
sudo tee \$SITE_CONFIG > /dev/null <<'EOF'
server {
    listen 80;
    server_name _;   # замените на ваш домен или IP, если нужно

    root $REMOTE_DIR;
    index index.html;

    location = /e {
        proxy_pass http://127.0.0.1:$RECEIVER_PORT/e;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    }

    location = /feedback {
        proxy_pass http://127.0.0.1:$RECEIVER_PORT/feedback;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    # Кэширование статических ресурсов
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Логи (опционально)
    access_log /var/log/nginx/${SERVICE_NAME}_access.log;
    error_log /var/log/nginx/${SERVICE_NAME}_error.log;
}
EOF

# Включаем сайт
sudo ln -sf \$SITE_CONFIG /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Проверяем и перезагружаем nginx
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl reload-or-restart nginx
ENDSSH

# ── 7. Получаем публичный IP виртуалки для вывода ────────────────────────────
PUBLIC_IP=$(yc compute instance get --id "$VM_ID" --format json | jq -r '.network_interfaces[0].primary_v4_address.one_to_one_nat.address // .network_interfaces[0].primary_v4_address.address')
if [[ -z "$PUBLIC_IP" || "$PUBLIC_IP" == "null" ]]; then
    PUBLIC_IP="<IP вашей ВМ>"
fi

echo ""
echo "✅ Деплой завершён!"
echo "🌐 Приложение доступно по адресу: http://$PUBLIC_IP"
echo ""
echo "📌 Полезные команды:"
echo "  yc compute ssh --id $VM_ID -- sudo systemctl status nginx"
echo "  yc compute ssh --id $VM_ID -- sudo systemctl status ${RECEIVER_SERVICE}"
echo "  yc compute ssh --id $VM_ID -- sudo tail -f /var/log/nginx/${SERVICE_NAME}_error.log"
echo "  yc compute ssh --id $VM_ID -- tail -f $SERVER_DIR/data/events.ndjson"
echo "  yc compute ssh --id $VM_ID -- node $SERVER_DIR/funnel.mjs --feedback"
echo "  # Обновить статику без переустановки nginx:"
echo "  ./deploy.sh $VM_ID"
