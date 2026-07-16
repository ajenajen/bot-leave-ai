# ========================================================
# Stage 1: Build Stage
# ========================================================
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

# Copy package configurations and install ALL dependencies
COPY package*.json tsconfig.json ./
RUN npm ci

# Copy source code and build TypeScript to JavaScript
COPY src/ ./src/
RUN npm run build

# ========================================================
# Stage 2: Production Execution Stage
# ========================================================
FROM node:20-alpine AS runner

WORKDIR /usr/src/app
ENV NODE_ENV=production

# Ensure directory is created and owned by node
RUN mkdir -p /usr/src/app && chown -R node:node /usr/src/app

# Copy built files and package files from builder with node user ownership
COPY --chown=node:node --from=builder /usr/src/app/dist ./dist
COPY --chown=node:node --from=builder /usr/src/app/package*.json ./

# Set security context: run container as non-root node user
USER node

# Install ONLY production dependencies securely (run as node)
RUN npm ci --only=production && npm cache clean --force

# Expose the configured HTTP port
EXPOSE 8080

# Launch the unified Discord Bot and Express Server
CMD ["node", "dist/index.js"]
