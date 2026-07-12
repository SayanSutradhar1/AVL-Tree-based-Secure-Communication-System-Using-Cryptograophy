# AVL Tree Secure Communication System - Web Client

This is the React web client for the AVL Tree-Based Secure Communication System. It provides an intuitive, high-performance interface for users to register, authenticate, manage messaging groups, exchange encrypted chat messages in real time, and securely upload and download group files.

---

## 🎨 Design & Experience Features

1. **Fluid Premium Aesthetics:** Built using deep dark mode visual tones, styled cards, responsive grid structures, and Outfit/Plus Jakarta typography.
2. **Interactive Key Tree Viewer:** Built-in React Flow visualizer allowing users and admins to inspect the self-balancing AVL key tree nodes, KEK derivations, and balance heights in real time.
3. **Responsive Viewport Layouts:** Optimizes grids, headers, and slide-in panels automatically across mobile, tablet, and desktop devices.
4. **Independent Scroll Containers:** Chat messaging viewports and Secure File Transfer vaults feature fixed header controls and independent inner scrolling to keep essential navigation sticky.
5. **Secure Full Key inspection:** Custom overlay dialogs allowing authorized users to inspect the full 256-bit symmetric derived root key and copy it to the clipboard.

---

## 🔒 Session Security & Integration Invariants

- **Zero-LocalStorage Architecture:** Strictly avoids writing authentication keys or JWTs to persistent disk storage (`localStorage`). Instead, session states are stored in tab-scoped, transient `sessionStorage` which is automatically wiped when the tab or window closes.
- **Robust OTP Verification & Revocation:**
  * Displays a dedicated verification interface when account creation completes.
  * Utilizes `AbortController` to cancel in-flight API requests on unmount.
  * Implements `beforeunload` window listeners and React unmount hook cleanup routines that fire a `keepalive` beacon request (`navigator.sendBeacon`) to `/auth/revoke-registration` if a user closes the tab or switches pages mid-verification, automatically deleting the unverified database document.

---

## 🔌 Environment Configuration

Create a `.env.local` file in the root of the `client/` folder:

```env
# Dynamic Microservice API Base URLs (No trailing slash)
VITE_GROUP_URL=http://localhost:5000
VITE_AUTH_URL=http://localhost:5050
VITE_FILE_TRANSFER_URL=http://localhost:5070
```

*Note: If `VITE_AUTH_URL` or `VITE_FILE_TRANSFER_URL` are not defined, the client dynamically derives them from `VITE_GROUP_URL` by replacing the port numbers automatically.*

---

## 🚀 Running & Building

### 1. Installation
Navigate to the client directory and install the packages:
```bash
cd client
npm install
```

### 2. Development Mode
Start Vite development server with Hot Module Replacement (HMR):
```bash
npm run dev
```

### 3. Production Build
Compile TypeScript, optimize assets, and package the static build:
```bash
npm run build
```
The output bundle will be written to `client/dist/`.
