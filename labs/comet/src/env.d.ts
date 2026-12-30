// “wrangler types” reads wrangler.jsonc and writes down what env has. These two are not in there:
// a secret, and the mail service, which is only there once you have switched it on.
interface NotInTheSettings {
  TURNSTILE_SECRET: string;
  EMAIL?: SendEmail;
}
interface Env extends NotInTheSettings {}
declare namespace Cloudflare {
  interface Env extends NotInTheSettings {}
}
