// shareId.js: short, URL-safe random IDs like "xK9mP2".
// Confusable characters (0/O, 1/l/I) are left out.
const CHARS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateShareId(length = 6) {
    let id = "";
    for (let i = 0; i < length; i++) {
        id += CHARS[Math.floor(Math.random() * CHARS.length)];
    }
    return id;
}
