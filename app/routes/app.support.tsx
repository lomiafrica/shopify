import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Button,
  Link,
} from "@shopify/polaris";

export default function SupportPage() {
  return (
    <Page fullWidth>
      <ui-title-bar title="Support" />
      <Layout>
        <Layout.Section>
          <Card roundedAbove="sm">
            <BlockStack gap="400">
              <InlineStack gap="300">
                <Button
                  url="mailto:hello@lomi.africa"
                  external
                  variant="primary"
                >
                  Email support
                </Button>
                <Button url="https://wa.me/2250160223401" external>
                  Message on WhatsApp
                </Button>
              </InlineStack>
              <InlineStack gap="400">
                <Link
                  url="https://docs.lomi.africa/build/ecommerce-extensions/shopify"
                  external
                >
                  Documentation
                </Link>
                <Link url="https://lomi.africa/faq" external>
                  FAQ
                </Link>
                <Link url="https://status.lomi.africa" external>
                  Status
                </Link>
              </InlineStack>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
