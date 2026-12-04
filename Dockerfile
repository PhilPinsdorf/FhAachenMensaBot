FROM node:22

WORKDIR /app

COPY package*.json ./
COPY src ./src
COPY img ./img
COPY tsconfig.json ./

RUN npm ci
# Use the TypeScript version pinned in package.json, not the latest global one
RUN npx tsc

CMD ["npm", "start"]