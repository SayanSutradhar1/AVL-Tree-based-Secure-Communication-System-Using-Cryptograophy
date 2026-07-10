# Stage 1: Build stage
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

# Copy package files to install dependencies
COPY package*.json ./

# Install all dependencies (including devDependencies for typescript compilation)
RUN npm install

# Copy the rest of the source code
COPY . .

# Compile TypeScript to JavaScript
RUN npm run build

# Stage 2: Production runtime stage
FROM node:20-alpine

WORKDIR /usr/src/app

# Change ownership of the work directory to the node user
RUN chown node:node /usr/src/app

# Switch to the non-root node user
USER node

# Copy package files with correct ownership
COPY --chown=node:node package*.json ./

# Install only production dependencies
RUN npm install --omit=dev

# Copy compiled JavaScript code from builder stage with correct ownership
COPY --chown=node:node --from=builder /usr/src/app/dist ./dist

# Expose the file transfer service port
EXPOSE 5070

# Run the compiled application
CMD ["npm", "start"]
