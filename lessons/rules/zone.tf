resource "cloudflare_ruleset" "door" {
  zone_id = var.zone_id
  name    = "Who may come in"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [
    {
      description = "The control room is private"
      expression  = "http.request.uri.path contains \"admin\""
      action      = "block"
    },
  ]
}
