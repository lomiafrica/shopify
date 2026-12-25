import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, useNavigation, Link } from "@remix-run/react";
import {
  Page,
  Card,
  BlockStack,
  Text,
  InlineStack,
  SkeletonPage,
  SkeletonBodyText,
  Banner,
  Button,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import { supabaseAdmin } from "@/app/lib/supabase/server";

interface RecentTransaction {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  customer_name: string | null;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  let isConfigured = false;
  let recentTransactions: RecentTransaction[] = [];
  let error: string | null = null;

  try {
    const { data: statsData, error: statsError } = await supabaseAdmin.rpc(
      "get_shopify_dashboard_stats",
      { p_shop: shop },
    );

    if (statsError) {
      console.error("Error fetching dashboard stats:", statsError);
      error = "Could not load dashboard data";
    } else if (statsData && statsData.length > 0) {
      isConfigured = Boolean(statsData[0].is_configured);
    }

    if (isConfigured) {
      const { data: txData, error: txError } = await supabaseAdmin.rpc(
        "get_shopify_recent_transactions",
        { p_shop: shop, p_limit: 5 },
      );

      if (txError) {
        console.warn("Error fetching recent transactions:", txError);
      } else if (txData) {
        recentTransactions = txData.map(
          (tx: {
            transaction_id: string;
            amount: number;
            currency: string;
            status: string;
            created_at: string;
            customer_name: string | null;
          }) => ({
            id: tx.transaction_id,
            amount: Number(tx.amount) || 0,
            currency: tx.currency || "XOF",
            status: tx.status || "unknown",
            created_at: tx.created_at,
            customer_name: tx.customer_name,
          }),
        );
      }
    }
  } catch (err) {
    console.error("Dashboard loader error:", err);
    error = "Failed to load dashboard data";
  }

  return {
    isConfigured,
    recentTransactions,
    error,
  };
};

const formatCurrency = (amount: number, currency = "XOF") => {
  if (currency === "XOF") {
    return `${new Intl.NumberFormat("fr-FR").format(amount)} F CFA`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
  }).format(amount);
};

const formatStatus = (status: string) =>
  status.charAt(0).toUpperCase() + status.slice(1);

export default function Index() {
  const { isConfigured, recentTransactions, error } =
    useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const isLoading = navigation.state === "loading";

  if (isLoading) {
    return (
      <SkeletonPage>
        <Card>
          <SkeletonBodyText lines={6} />
        </Card>
      </SkeletonPage>
    );
  }

  return (
    <Page fullWidth>
      <ui-title-bar title="Dashboard" />
      <BlockStack gap="400">
        {error && (
          <Banner tone="warning">
            <p>{error}</p>
          </Banner>
        )}

        {!isConfigured && (
          <Banner
            title="Connect your lomi. account"
            tone="info"
            action={{ content: "Open settings", url: "/app/settings" }}
          >
            <p>Add your secret key in Settings to accept cart payments.</p>
          </Banner>
        )}

        <Card>
          <BlockStack gap="400">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h2" variant="headingMd">
                Recent transactions
              </Text>
              {recentTransactions.length > 0 && (
                <Link to="/app/transactions">
                  <Button variant="plain">View all</Button>
                </Link>
              )}
            </InlineStack>

            {recentTransactions.length > 0 ? (
              <BlockStack gap="300">
                {recentTransactions.map((tx) => (
                  <InlineStack
                    key={tx.id}
                    align="space-between"
                    blockAlign="center"
                  >
                    <BlockStack gap="050">
                      <Text as="span" variant="bodyMd">
                        {tx.customer_name || tx.id.slice(0, 8)}
                      </Text>
                      <Text as="span" variant="bodySm" tone="subdued">
                        {new Date(tx.created_at).toLocaleDateString()}
                      </Text>
                    </BlockStack>
                    <InlineStack gap="400" blockAlign="center">
                      <Text
                        as="span"
                        variant="bodySm"
                        tone={
                          tx.status === "completed"
                            ? "success"
                            : tx.status === "failed"
                              ? "critical"
                              : "subdued"
                        }
                      >
                        {formatStatus(tx.status)}
                      </Text>
                      <Text as="span" variant="bodyMd" fontWeight="semibold">
                        {formatCurrency(tx.amount, tx.currency)}
                      </Text>
                    </InlineStack>
                  </InlineStack>
                ))}
              </BlockStack>
            ) : (
              <Text as="p" tone="subdued">
                No transactions yet
              </Text>
            )}
          </BlockStack>
        </Card>
      </BlockStack>
    </Page>
  );
}
