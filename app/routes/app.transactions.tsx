import {
  Page,
  Layout,
  Card,
  DataTable,
  Filters,
  Button,
  BlockStack,
  Box,
  ChoiceList,
  InlineStack,
  SkeletonBodyText,
  Text,
  Banner,
  Pagination,
} from "@shopify/polaris";
import { useCallback, useEffect } from "react";
import { useFetcher, useSearchParams } from "@remix-run/react";

interface Transaction {
  transaction_id: string;
  created_at: string;
  gross_amount: number;
  net_amount: number;
  fee_amount: number;
  currency_code: string;
  status: string;
  transaction_type: string;
  customer_name?: string;
  customer_email?: string;
  product_name?: string;
  product_description?: string;
}

interface TransactionsData {
  transactions: Transaction[];
  hasMore: boolean;
  totalCount?: number;
}

interface ErrorData {
  error: string;
}

type FetcherData = TransactionsData | ErrorData;

const PAGE_SIZE = 20;

export default function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryValue = searchParams.get("search") ?? "";
  const statusParam = searchParams.get("status") ?? "";
  const selectedStatus = statusParam ? [statusParam] : [];
  const currentPage = Math.max(
    1,
    parseInt(searchParams.get("page") || "1") || 1,
  );
  const fetcher = useFetcher<FetcherData>();

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true, preventScrollReset: true },
      );
    },
    [setSearchParams],
  );

  const handleStatusChange = useCallback(
    (value: string[]) => updateParams({ status: value[0] ?? null, page: null }),
    [updateParams],
  );

  const handleFiltersQueryChange = useCallback(
    (value: string) => updateParams({ search: value, page: null }),
    [updateParams],
  );

  const handleQueryValueRemove = useCallback(
    () => updateParams({ search: null, page: null }),
    [updateParams],
  );
  const handleClearAll = useCallback(
    () => updateParams({ status: null, search: null, page: null }),
    [updateParams],
  );

  const handleRefresh = useCallback(() => {
    fetcher.load(
      `/api/transactions?page=${currentPage}&pageSize=${PAGE_SIZE}&search=${encodeURIComponent(queryValue)}${statusParam ? `&status=${statusParam}` : ""}`,
    );
    // Note: `fetcher` is intentionally excluded from dependencies as it changes identity
    // on every render in Remix, which would cause an infinite loop with the useEffect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, queryValue, statusParam]);

  const handlePageChange = useCallback(
    (page: number) => updateParams({ page: page > 1 ? String(page) : null }),
    [updateParams],
  );

  // Load data on mount and when filters change
  useEffect(() => {
    handleRefresh();
  }, [handleRefresh]);

  const filters = [
    {
      key: "status",
      label: "Status",
      filter: (
        <ChoiceList
          title="Status"
          titleHidden
          choices={[
            { label: "Pending", value: "pending" },
            { label: "Completed", value: "completed" },
            { label: "Failed", value: "failed" },
            { label: "Refunded", value: "refunded" },
            { label: "Expired", value: "expired" },
          ]}
          selected={selectedStatus}
          onChange={handleStatusChange}
        />
      ),
      shortcut: true,
    },
  ];

  // Transform transactions data for DataTable
  const rows =
    fetcher.data && "transactions" in fetcher.data
      ? fetcher.data.transactions.map((tx: Transaction) => [
          tx.transaction_id.substring(0, 8),
          new Date(tx.created_at).toLocaleDateString(),
          tx.customer_name || tx.customer_email || "No customer",
          `${tx.gross_amount.toLocaleString()} ${tx.currency_code}`,
          `${tx.net_amount.toLocaleString()} ${tx.currency_code}`,
          tx.status.charAt(0).toUpperCase() + tx.status.slice(1),
        ])
      : [];

  const isLoading = fetcher.state === "loading";
  const hasError = fetcher.data && "error" in fetcher.data;
  const hasFilters = Boolean(queryValue) || selectedStatus.length > 0;

  return (
    <Page fullWidth>
      <ui-title-bar title="Transactions" />
      <Layout>
        <Layout.Section>
          {hasError ? (
            <Banner tone="critical">
              <Text variant="bodyMd" as="p">
                {(fetcher.data as ErrorData).error}
              </Text>
            </Banner>
          ) : (
            <Card roundedAbove="sm">
              <BlockStack gap="400">
                <InlineStack
                  align="space-between"
                  blockAlign="center"
                  gap="300"
                >
                  <div style={{ flex: 1 }}>
                    <Filters
                      queryValue={queryValue}
                      filters={filters}
                      onQueryChange={handleFiltersQueryChange}
                      onQueryClear={handleQueryValueRemove}
                      onClearAll={handleClearAll}
                    />
                  </div>
                  <Button onClick={handleRefresh} loading={isLoading}>
                    Refresh
                  </Button>
                </InlineStack>

                {!fetcher.data ? (
                  <SkeletonBodyText lines={8} />
                ) : rows.length === 0 ? (
                  <Box paddingBlock="400">
                    <BlockStack gap="300" inlineAlign="center">
                      <Text variant="bodyMd" as="p" tone="subdued">
                        {hasFilters
                          ? "No transactions match these filters"
                          : "No transactions yet"}
                      </Text>
                      {hasFilters ? (
                        <Button onClick={handleClearAll}>Clear filters</Button>
                      ) : null}
                    </BlockStack>
                  </Box>
                ) : (
                  <>
                    <DataTable
                      columnContentTypes={[
                        "text",
                        "text",
                        "text",
                        "numeric",
                        "numeric",
                        "text",
                      ]}
                      headings={[
                        "Transaction ID",
                        "Date",
                        "Customer",
                        "Gross",
                        "Net",
                        "Status",
                      ]}
                      rows={rows}
                    />

                    {fetcher.data &&
                      "totalCount" in fetcher.data &&
                      fetcher.data.totalCount &&
                      fetcher.data.totalCount > PAGE_SIZE && (
                        <InlineStack align="center">
                          <Pagination
                            hasPrevious={currentPage > 1}
                            hasNext={fetcher.data.hasMore}
                            onPrevious={() => handlePageChange(currentPage - 1)}
                            onNext={() => handlePageChange(currentPage + 1)}
                            label={`Page ${currentPage}`}
                          />
                        </InlineStack>
                      )}
                  </>
                )}
              </BlockStack>
            </Card>
          )}
        </Layout.Section>
      </Layout>
    </Page>
  );
}
