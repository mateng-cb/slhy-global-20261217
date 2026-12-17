FROM nginx:stable-alpine
COPY nginx.conf.example /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
RUN nginx -t
EXPOSE 8080
