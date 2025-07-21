## 🔐 **Secure WebSocket Messaging – 2-Layer Security**

### ✅ 1. **JWT Authentication (on WebSocket Connect)**

1. User logs in → gets a **JWT**.
2. Flutter connects to WebSocket with `?token=JWT_HERE`.
3. Backend verifies the token:

   - ✅ If valid → allow and join user to room.
   - ❌ If invalid → reject with “Unauthorized”.

---

### 🔒 2. **End-to-End Encryption (E2EE)**

1. Each user has a **shared AES key** per chat.
2. Sender encrypts message using this AES key before sending.
3. Server just **forwards** the encrypted message — doesn’t decrypt.
4. Receiver uses the same AES key to **decrypt** the message on their device.

---

## 💬 Example Flow:

> User A sends → Encrypted → Server forwards → User B decrypts.
