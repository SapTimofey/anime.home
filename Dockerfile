FROM node:20.16.0
LABEL authors="tima"

WORKDIR /app

COPY package.json /app/package.json
COPY package-lock.json /app/package-lock.json

COPY . /app

CMD ["node", "server.js"]

RUN apt-get update && apt-get install -y default-mysql-client