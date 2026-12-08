#!/bin/bash
set -e

DOMAIN=${1:-depvion.com}
EMAIL=${2:-admin@depvion.com}

mkdir -p certbot/conf/live/$DOMAIN certbot/www
sed -i "s/depvion.com/$DOMAIN/g" nginx/conf.d/depvion.conf

openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
  -keyout certbot/conf/live/$DOMAIN/privkey.pem \
  -out certbot/conf/live/$DOMAIN/fullchain.pem \
  -subj "/CN=$DOMAIN" 2>/dev/null

docker compose up -d nginx
sleep 3

rm -rf certbot/conf/live/$DOMAIN
docker compose run --rm certbot certonly \
  --webroot --webroot-path=/var/www/certbot \
  --email $EMAIL --agree-tos --no-eff-email \
  -d $DOMAIN

docker compose exec nginx nginx -s reload
