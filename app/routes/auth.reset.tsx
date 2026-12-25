import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { redirect } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import {
  Button,
  Card,
  Page,
  Text,
  Banner,
  AppProvider,
} from "@shopify/polaris";
import polarisTranslations from "@shopify/polaris/locales/en.json";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import { SupabaseSessionStorage } from "@/app/lib/utils/session-storage";

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  const shop = url.searchParams.get("shop");

  return {
    error,
    shop: shop || "lomi-test-build.myshopify.com",
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const formData = await request.formData();
  // SAFETY: Boundary value matches the asserted domain type at this call site.
  const shop = formData.get("shop") as string;

  if (shop) {
    const sessionStorage = new SupabaseSessionStorage();

    // Delete all sessions for this shop
    const existingSessions = await sessionStorage.findSessionsByShop(shop);
    if (existingSessions.length > 0) {
      const sessionIds = existingSessions.map((session) => session.id);
      await sessionStorage.deleteSessions(sessionIds);
      console.log(
        `[AuthReset] Deleted ${sessionIds.length} sessions for shop: ${shop}`,
      );
    }

    // Redirect to login to start fresh OAuth flow
    return redirect(`/auth/login?shop=${encodeURIComponent(shop)}`);
  }

  return redirect("/auth/login");
};

export default function AuthReset() {
  const { error, shop } = useLoaderData<typeof loader>();

  return (
    <AppProvider i18n={polarisTranslations}>
      <Page title="Reset authentication">
        <Card>
          <div style={{ padding: "20px" }}>
            {error && (
              <div style={{ marginBottom: "20px" }}>
                <Banner title="Authentication failed" tone="critical">
                  <Text as="p">
                    {error === "callback_failed"
                      ? "The sign-in callback failed."
                      : `Error: ${error}`}
                  </Text>
                </Banner>
              </div>
            )}
            <Form method="post">
              <input type="hidden" name="shop" value={shop} />
              <Button submit variant="primary">
                Reset authentication
              </Button>
            </Form>
          </div>
        </Card>
      </Page>
    </AppProvider>
  );
}
