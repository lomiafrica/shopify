export function resolveLomiApiBaseUrl(apiKey: string): string {
  const key = apiKey.toLowerCase();
  if (key.includes("_test_") || key.includes("sk_test")) {
    return "https://sandbox.api.lomi.africa";
  }
  return "https://api.lomi.africa";
}

export function isTestLomiApiKey(apiKey: string): boolean {
  const key = apiKey.toLowerCase();
  return key.includes("_test_") || key.includes("sk_test");
}

export function formatMerchantFacingApiError(
  httpCode: number,
  detail: string,
  testMode: boolean,
  reference?: string,
): string {
  const ref = reference ? ` ${reference}` : "";
  const modeLabel = testMode ? "test" : "live";

  switch (httpCode) {
    case 401:
      return `Invalid secret key for ${modeLabel} mode. Copy the key from the lomi. dashboard and make sure it matches ${modeLabel} mode.${ref}`;
    case 403:
      return `This API key cannot perform this action. Check key permissions in the lomi. dashboard.${ref}`;
    case 404:
      return `lomi. could not find this resource. Check that the secret key matches test or live mode.${ref}`;
    case 422:
      return `Payment could not be created: ${detail}.${ref}`;
    default:
      return `lomi. returned an error (${httpCode}): ${detail}.${ref}`;
  }
}

export type SetupHealthCheck = {
  label: string;
  status: "ok" | "warning" | "error" | "info";
  message: string;
};

export async function fetchSetupHealthChecks(
  apiKey: string | null | undefined,
  webhookSecret: string | null | undefined,
): Promise<SetupHealthCheck[]> {
  const testMode = apiKey ? isTestLomiApiKey(apiKey) : true;
  const checks: SetupHealthCheck[] = [
    {
      label: "Secret key",
      status: apiKey ? "ok" : "error",
      message: apiKey
        ? "Configured"
        : "Missing. Paste your test or live secret key below.",
    },
    {
      label: "Webhook secret",
      status: webhookSecret ? "ok" : "warning",
      message: webhookSecret
        ? "Configured"
        : "Missing. Add it so payment and refund updates reach Shopify.",
    },
  ];

  if (!apiKey) {
    return checks;
  }

  const baseUrl = resolveLomiApiBaseUrl(apiKey);
  try {
    const response = await fetch(`${baseUrl}/me`, {
      headers: {
        "X-API-Key": apiKey,
        Accept: "application/json",
      },
    });
    const body = await response.json().catch(() => null);
    const reference =
      body?.request_id != null
        ? `(Reference: ${String(body.request_id)})`
        : body?.correlation_id != null
          ? `(Reference: ${String(body.correlation_id)})`
          : undefined;

    if (!response.ok) {
      const detail =
        (body && (body.message || body.error?.message)) || "Request failed";
      checks.push({
        label: "Connection",
        status: "error",
        message: formatMerchantFacingApiError(
          response.status,
          String(detail),
          testMode,
          reference,
        ),
      });
      return checks;
    }

    checks.push({
      label: "Connection",
      status: "ok",
      message: "Connected",
    });
  } catch {
    checks.push({
      label: "Connection",
      status: "error",
      message:
        "Could not reach lomi. Check your network and secret key, then try again.",
    });
  }

  return checks;
}
