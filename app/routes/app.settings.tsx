import {
  Page,
  Layout,
  Card,
  FormLayout,
  TextField,
  Button,
  Text,
  BlockStack,
  Box,
  Banner,
  InlineStack,
  Checkbox,
  Divider,
  Select,
  Badge,
} from "@shopify/polaris";
import { useState, useCallback } from "react";
import { useFetcher, useLoaderData } from "@remix-run/react";
import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { authenticate } from "~/shopify.server";
import { supabaseAdmin } from "@/app/lib/supabase/server";
import {
  fetchSetupHealthChecks,
  isTestLomiApiKey,
  type SetupHealthCheck,
} from "@/app/lib/lomi/merchant-errors";

// Loader to check if the shop is already configured
export async function loader({ request }: LoaderFunctionArgs) {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const webhookUrl = `${url.origin}/api/webhooks/lomi/payment-success`;

  try {
    const { data: settings } = await supabaseAdmin.rpc(
      "get_shopify_shop_settings",
      {
        p_shop: session.shop,
      },
    );

    const shopSettings = settings && settings.length > 0 ? settings[0] : null;
    const setupHealth = await fetchSetupHealthChecks(
      shopSettings?.api_key,
      shopSettings?.webhook_secret,
    );

    return json({
      shop: session.shop,
      isConfigured: shopSettings?.is_configured || false,
      maskedKey: shopSettings?.api_key
        ? shopSettings.api_key.length > 12
          ? shopSettings.api_key.substring(0, 12) + "••••••••••••••••"
          : "••••••••••••••••"
        : null,
      isTestMode: shopSettings?.api_key
        ? isTestLomiApiKey(shopSettings.api_key)
        : true,
      setupHealth,
      maskedWebhookSecret: shopSettings?.webhook_secret
        ? shopSettings.webhook_secret.length > 5
          ? shopSettings.webhook_secret.substring(0, 5) + "••••••••••••••••"
          : "••••••••••••••••"
        : null,
      webhookUrl,
      allowCouponCode: shopSettings?.allow_coupon_code ?? false,
      requireBillingAddress: shopSettings?.require_billing_address ?? true,
      shippingMode: shopSettings?.shipping_mode ?? "subtotal_only",
      flatShippingFee:
        shopSettings?.flat_shipping_fee != null
          ? String(shopSettings.flat_shipping_fee)
          : "",
    });
  } catch (error) {
    console.error("Error loading settings:", error);
    return json({
      shop: session.shop,
      isConfigured: false,
      maskedKey: null,
      maskedWebhookSecret: null,
      webhookUrl,
      // SAFETY: Boundary value matches the asserted domain type at this call site.
      setupHealth: [] as SetupHealthCheck[],
      isTestMode: true,
      allowCouponCode: false,
      requireBillingAddress: true,
      shippingMode: "subtotal_only",
      flatShippingFee: "",
    });
  }
}

export default function SettingsPage() {
  const fetcher = useFetcher();
  const loaderData = useLoaderData<typeof loader>();

  const [apiKey, setApiKey] = useState(loaderData.maskedKey || "");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [copied, setCopied] = useState(false);

  // Checkout settings
  const [allowCouponCode, setAllowCouponCode] = useState(
    loaderData.allowCouponCode,
  );
  const [requireBillingAddress, setRequireBillingAddress] = useState(
    loaderData.requireBillingAddress,
  );
  const [shippingMode, setShippingMode] = useState(loaderData.shippingMode);
  const [flatShippingFee, setFlatShippingFee] = useState(
    loaderData.flatShippingFee,
  );

  const shippingModeOptions = [
    {
      label: "Subtotal only",
      value: "subtotal_only",
    },
    {
      label: "Subtotal plus flat shipping fee",
      value: "subtotal_plus_flat_fee",
    },
  ];

  const isSubmitting = fetcher.state === "submitting";
  // SAFETY: Boundary value matches the asserted domain type at this call site.
  const fetcherResponse = fetcher.data as
    { success?: boolean; message?: string } | undefined;
  const showSuccess = fetcherResponse?.success === true;
  const error =
    fetcherResponse?.success === false ? fetcherResponse.message : null;
  const isConfigured = loaderData.isConfigured || showSuccess;

  // Only surface checks that need the merchant's attention.
  const setupIssues = loaderData.setupHealth.filter(
    (check) => check.status === "warning" || check.status === "error",
  );

  const handleSubmit = useCallback(() => {
    if (!apiKey.trim()) {
      return;
    }

    const formData = new FormData();
    formData.append("lomiApiKey", apiKey);
    if (webhookSecret.trim()) {
      formData.append("lomiWebhookSecret", webhookSecret);
    }
    // Add checkout settings
    formData.append("allowCouponCode", String(allowCouponCode));
    formData.append("requireBillingAddress", String(requireBillingAddress));
    formData.append("shippingMode", shippingMode);
    formData.append("flatShippingFee", flatShippingFee);

    fetcher.submit(formData, {
      method: "POST",
      action: "/api/validate-lomi-key",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    apiKey,
    webhookSecret,
    allowCouponCode,
    requireBillingAddress,
    shippingMode,
    flatShippingFee,
  ]);

  const handleCopyUrl = useCallback(() => {
    navigator.clipboard.writeText(loaderData.webhookUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [loaderData.webhookUrl]);

  return (
    <Page fullWidth>
      <ui-title-bar title="Settings" />
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            {showSuccess && (
              <Banner title="Connected to lomi." tone="success" />
            )}

            {error && (
              <Banner title="Could not save settings" tone="critical">
                <p>{error}</p>
              </Banner>
            )}

            {setupIssues.length > 0 && (
              <Card roundedAbove="sm">
                <BlockStack gap="300">
                  <Text variant="headingMd" as="h2">
                    Setup issues
                  </Text>
                  <BlockStack gap="200">
                    {setupIssues.map((check) => (
                      <InlineStack
                        key={check.label}
                        gap="300"
                        blockAlign="start"
                        wrap={false}
                      >
                        <Box minWidth="160px">
                          <Text as="span" fontWeight="semibold">
                            {check.label}
                          </Text>
                        </Box>
                        <Text as="span" tone="subdued">
                          {check.message}
                        </Text>
                      </InlineStack>
                    ))}
                  </BlockStack>
                </BlockStack>
              </Card>
            )}

            <Card roundedAbove="sm">
              <BlockStack gap="400">
                <InlineStack gap="200" blockAlign="center">
                  <Text variant="headingMd" as="h2">
                    {isConfigured ? "lomi. connection" : "Connect to lomi."}
                  </Text>
                  {isConfigured && loaderData.isTestMode && (
                    <Badge tone="attention">Test mode</Badge>
                  )}
                </InlineStack>
                <FormLayout>
                  <TextField
                    label="Secret key"
                    value={apiKey}
                    onChange={setApiKey}
                    type="password"
                    autoComplete="off"
                    placeholder="lomi_sk_..."
                    requiredIndicator
                  />

                  <Divider />

                  <Text variant="headingSm" as="h3">
                    Webhook
                  </Text>

                  <TextField
                    label="Webhook URL"
                    value={loaderData.webhookUrl}
                    autoComplete="off"
                    readOnly
                    connectedRight={
                      <Button
                        onClick={handleCopyUrl}
                        accessibilityLabel="Copy webhook URL"
                        size="large"
                      >
                        {copied ? "Copied" : "Copy"}
                      </Button>
                    }
                  />

                  <TextField
                    label="Webhook secret"
                    value={webhookSecret}
                    onChange={setWebhookSecret}
                    type="password"
                    autoComplete="off"
                    placeholder={loaderData.maskedWebhookSecret || "whsec_..."}
                  />

                  <Divider />

                  <Text variant="headingSm" as="h3">
                    Checkout options
                  </Text>

                  <Checkbox
                    label="Allow lomi. discount codes"
                    checked={allowCouponCode}
                    onChange={setAllowCouponCode}
                  />

                  <Checkbox
                    label="Require billing address"
                    checked={requireBillingAddress}
                    onChange={setRequireBillingAddress}
                  />

                  <Select
                    label="Shipping"
                    options={shippingModeOptions}
                    onChange={setShippingMode}
                    value={shippingMode}
                  />

                  {shippingMode === "subtotal_plus_flat_fee" ? (
                    <TextField
                      label="Flat shipping fee"
                      type="number"
                      value={flatShippingFee}
                      onChange={setFlatShippingFee}
                      autoComplete="off"
                    />
                  ) : null}

                  <InlineStack align="end">
                    <Button
                      onClick={handleSubmit}
                      loading={isSubmitting}
                      variant="primary"
                    >
                      {isConfigured ? "Save settings" : "Connect to lomi."}
                    </Button>
                  </InlineStack>
                </FormLayout>
              </BlockStack>
            </Card>

            {isConfigured && (
              <Card roundedAbove="sm">
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h2">
                    Add the payment button to your cart
                  </Text>
                  <Text as="p">1. Go to Online Store, Themes, Customize.</Text>
                  <Text as="p">2. Open the Cart template.</Text>
                  <Text as="p">
                    3. Add the &ldquo;Pay with lomi.&rdquo; app block.
                  </Text>
                  <Text as="p">4. Save and test a payment from the cart.</Text>
                </BlockStack>
              </Card>
            )}
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
