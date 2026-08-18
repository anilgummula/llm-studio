# Dev-mode container: runs the Vite dev server directly, matching how the
# rest of this stack (docker compose up) is meant to be used on a VM.
# For an actual production build/deploy, run `npm run build` and serve
# the static `dist/` output from nginx or similar instead.
FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]
