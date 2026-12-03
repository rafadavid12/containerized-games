FROM nginx:alpine

LABEL maintainer="Rafael David Mota López"

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY ./src /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]