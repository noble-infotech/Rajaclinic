// Email check used for patients and staff. Returns an error message, or "" when the address is fine.
const FORMAT = /^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;
const GMAIL_TYPOS = /^(gmial|gmai|gmal|gmaill|gnail|gmail\.co|gamil|gmil|gimail|gemail)\.(com|co|in)$|^gmail\.(con|cm|coom|om|vom|comm)$/i;

export function emailProblem(value) {
  const email = String(value ?? "").trim();
  if (!email) return "";
  if (email.length > 254 || email.includes("..") || !FORMAT.test(email)) return "Enter a valid email address, like name@gmail.com.";
  const domain = email.split("@")[1];
  if (GMAIL_TYPOS.test(domain)) return "Check the spelling. Did you mean gmail.com?";
  return "";
}
