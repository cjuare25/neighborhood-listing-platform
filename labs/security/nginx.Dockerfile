FROM nginxinc/nginx-unprivileged:stable-alpine
COPY labs/security/nginx.conf /etc/nginx/nginx.conf
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
