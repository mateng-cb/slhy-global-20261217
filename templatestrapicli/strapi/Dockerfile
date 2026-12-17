# 仅运行环境；依赖在 entrypoint 的 npm ci 时装进 node_modules 卷
FROM node:20-alpine

RUN apk add --no-cache build-base python3

WORKDIR /srv/app

COPY docker/entrypoint.sh /usr/local/bin/strapi-entrypoint.sh
RUN chmod +x /usr/local/bin/strapi-entrypoint.sh

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=1337

EXPOSE 1337

ENTRYPOINT ["/usr/local/bin/strapi-entrypoint.sh"]
CMD ["npm", "run", "start"]
