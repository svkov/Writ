#!/bin/bash
# Usage: ./deploy-frontend.sh [--bootstrap] <vm-id>
# Example: ./deploy-frontend.sh fhmu9277irq2s7mdku3j
#   --bootstrap  First deploy to a clean server: installs nginx and creates config.
#                Subsequent deploys just update static files and reload nginx.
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

VM_ID="${POSITIONAL_ARGS[0]:?Usage: ./deploy-frontend.sh [--bootstrap] <vm-id>}"
REMOTE_DIR="/var/www/automate_rpg"      # куда положим статику
SERVICE_NAME="automate_rpg"             # для имени конфига nginx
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

# ── 3. Создаём целевую директорию на сервере ─────────────────────────────────
remote sudo mkdir -p "$REMOTE_DIR"
remote sudo chown "$REMOTE_USER:$REMOTE_USER" "$REMOTE_DIR"

# ── 4. Копируем содержимое dist/ на сервер (через tar) ──────────────────────
echo "==> Syncing static files..."
tar czf - -C ./dist . | remote tar xzf - -C "$REMOTE_DIR"

# ── 5. Настройка nginx (только при --bootstrap) ─────────────────────────────
if [[ "$BOOTSTRAP" == "1" ]]; then
    echo "==> Bootstrapping nginx..."
    remote bash << ENDSSH
set -euo pipefail

# Установка nginx
sudo DEBIAN_FRONTEND=noninteractive apt-get update -qq
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nginx

# Создаём конфиг сайта
SITE_CONFIG="/etc/nginx/sites-available/$SERVICE_NAME"
sudo tee \$SITE_CONFIG > /dev/null <<'EOF'
server {
    listen 80;
    server_name _;   # замените на ваш домен или IP, если нужно

    root $REMOTE_DIR;
    index index.html;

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
sudo systemctl restart nginx
ENDSSH
else
    # Если nginx уже настроен – просто перезагружаем, чтобы подхватились новые файлы
    echo "==> Reloading nginx..."
    remote sudo systemctl reload nginx
fi

# ── 6. Получаем публичный IP виртуалки для вывода ────────────────────────────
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
echo "  yc compute ssh --id $VM_ID -- sudo tail -f /var/log/nginx/${SERVICE_NAME}_error.log"
echo "  # Обновить статику без переустановки nginx:"
echo "  ./deploy-frontend.sh $VM_ID"