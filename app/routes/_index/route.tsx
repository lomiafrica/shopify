import type { LoaderFunctionArgs } from "@remix-run/node";
import { redirect } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import { useState } from "react";
import {
  AppProvider as PolarisAppProvider,
  Button,
  Card,
  FormLayout,
  Text,
  TextField,
} from "@shopify/polaris";
import polarisTranslations from "@shopify/polaris/locales/en.json";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";

import shopify from "~/shopify.server";

import styles from "./styles.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  return { showForm: Boolean(shopify.login) };
};

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export default function App() {
  const { showForm } = useLoaderData<typeof loader>();
  const [shop, setShop] = useState("");

  return (
    <PolarisAppProvider i18n={polarisTranslations}>
      <div className={styles.index}>
        <div className={styles.content}>
          <h1 className={styles.heading}>
            <img src="/lomi_d.webp" alt="lomi." className={styles.logoImage} />
          </h1>
          {showForm && (
            <Card>
              <Form method="post" action="/auth/login">
                <FormLayout>
                  <Text variant="headingMd" as="h2">
                    Log in
                  </Text>
                  <TextField
                    type="text"
                    name="shop"
                    label="Shop domain"
                    placeholder="my-shop-domain.myshopify.com"
                    value={shop}
                    onChange={setShop}
                    autoComplete="on"
                  />
                  <Button submit>Log in</Button>
                </FormLayout>
              </Form>
            </Card>
          )}
        </div>
      </div>
    </PolarisAppProvider>
  );
}
