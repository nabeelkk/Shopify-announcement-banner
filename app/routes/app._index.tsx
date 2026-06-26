import { useEffect, useState } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import {
  Page,
  Layout,
  Card,
  TextField,
  Button,
  BlockStack,
  InlineStack,
  IndexTable,
  Text,
  Box,
  Divider,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import connectMongoDB from "../db.mongodb";
import { AnnouncementLog } from "../models/AnnouncementLog";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);

  // 1. Fetch current metafield from Shopify
  let currentAnnouncement = "";
  let shopName = "";
  try {
    const shopQueryResponse = await admin.graphql(`
      query {
        shop {
          name
          metafield(namespace: "my_app", key: "announcement") {
            value
          }
        }
      }
    `);
    const shopQueryJson = await shopQueryResponse.json();
    const shop = shopQueryJson.data?.shop || {};
    shopName = shop.name || "";
    currentAnnouncement = shop.metafield?.value || "";
  } catch (error) {
    console.error("Error fetching shop data:", error);
  }

  // 2. Fetch history from MongoDB
  let history: any[] = [];
  try {
    await connectMongoDB();
    const logs = await AnnouncementLog.find({ shop: session.shop })
      .sort({ createdAt: -1 })
      .limit(10);
    
    history = logs.map((log) => ({
      id: log._id.toString(),
      text: log.text,
      createdAt: log.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error("Error fetching MongoDB logs:", error);
  }

  return {
    shopName,
    currentAnnouncement,
    history,
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);

  const formData = await request.formData();
  const announcementText = formData.get("announcementText");

  if (typeof announcementText !== "string") {
    return { error: "Invalid announcement text" };
  }

  // 1. Ensure metafield definition exists on Shop with Storefront PUBLIC_READ access
  try {
    const defQuery = await admin.graphql(`
      query {
        metafieldDefinitions(first: 1, ownerType: SHOP, query: "namespace:my_app AND key:announcement") {
          edges {
            node {
              id
            }
          }
        }
      }
    `);
    const defQueryJson = await defQuery.json();
    const exists = defQueryJson.data?.metafieldDefinitions?.edges?.length > 0;

    if (!exists) {
      const defCreate = await admin.graphql(`
        mutation CreateShopMetafieldDefinition($definition: MetafieldDefinitionInput!) {
          metafieldDefinitionCreate(definition: $definition) {
            createdDefinition {
              id
            }
            userErrors {
              field
              message
            }
          }
        }
      `, {
        variables: {
          definition: {
            name: "Announcement Text",
            namespace: "my_app",
            key: "announcement",
            type: "single_line_text_field",
            ownerType: "SHOP",
            access: {
              storefront: "PUBLIC_READ"
            }
          }
        }
      });
      const defCreateJson = await defCreate.json();
      const userErrors = defCreateJson.data?.metafieldDefinitionCreate?.userErrors || [];
      if (userErrors.length > 0) {
        console.error("Metafield definition creation user errors:", userErrors);
      }
    }
  } catch (error) {
    console.error("Error checking/creating metafield definition:", error);
  }

  // 2. Fetch Shop ID
  const shopQuery = await admin.graphql(`
    query {
      shop {
        id
      }
    }
  `);
  const shopQueryJson = await shopQuery.json();
  const shopId = shopQueryJson.data?.shop?.id;

  if (!shopId) {
    return { error: "Failed to fetch shop ID" };
  }

  // 3. Set the Metafield on the Shop
  const metafieldResponse = await admin.graphql(`
    mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields {
          id
          value
        }
        userErrors {
          field
          message
        }
      }
    }
  `, {
    variables: {
      metafields: [
        {
          ownerId: shopId,
          namespace: "my_app",
          key: "announcement",
          type: "single_line_text_field",
          value: announcementText,
        }
      ]
    }
  });

  const metafieldJson = await metafieldResponse.json();
  const metafieldErrors = metafieldJson.data?.metafieldsSet?.userErrors || [];
  if (metafieldErrors.length > 0) {
    return { error: metafieldErrors[0].message };
  }

  // 4. Save to MongoDB database (audit trail)
  try {
    await connectMongoDB();
    const log = new AnnouncementLog({
      shop: session.shop,
      text: announcementText,
    });
    await log.save();
  } catch (dbError) {
    console.error("Failed to save announcement to MongoDB:", dbError);
  }

  return { success: true, updatedValue: announcementText };
};

export default function Index() {
  const { shopName, currentAnnouncement, history } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();

  const [announcementText, setAnnouncementText] = useState(currentAnnouncement);

  const isLoading =
    ["loading", "submitting"].includes(fetcher.state) &&
    fetcher.formMethod === "POST";

  useEffect(() => {
    if (fetcher.data && "success" in fetcher.data && fetcher.data.success) {
      shopify.toast.show("Announcement saved and synced!");
    } else if (fetcher.data && "error" in fetcher.data && fetcher.data.error) {
      shopify.toast.show(`Error: ${fetcher.data.error}`, { isError: true });
    }
  }, [fetcher.data, shopify]);

  const handleSave = () => {
    fetcher.submit({ announcementText }, { method: "POST" });
  };

  const resourceName = {
    singular: "announcement log",
    plural: "announcement logs",
  };

  const rowMarkup = history.map(
    ({ id, text, createdAt }, index) => (
      <IndexTable.Row id={id} key={id} position={index}>
        <IndexTable.Cell>
          <Text variant="bodyMd" fontWeight="bold" as="span">
            {text || <span style={{ color: "#8c9196", fontStyle: "italic" }}>[Empty]</span>}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>
          {new Date(createdAt).toLocaleString()}
        </IndexTable.Cell>
      </IndexTable.Row>
    ),
  );

  return (
    <Page title="Announcement Banner Dashboard" subtitle={`Store: ${shopName}`}>
      <Layout>
        {/* Settings Column */}
        <Layout.Section>
          <BlockStack gap="500">
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  Update Announcement Text
                </Text>
                <Text variant="bodyMd" as="p" tone="subdued">
                  Set the banner text that will display on your online store. Leaving it empty will hide the banner.
                </Text>
                <TextField
                  label="Announcement Text"
                  value={announcementText}
                  onChange={setAnnouncementText}
                  autoComplete="off"
                  placeholder="e.g. Sale 50% Off! Use code SALE50"
                  maxLength={100}
                  showCharacterCount
                  disabled={isLoading}
                />
                <InlineStack align="end">
                  <Button
                    variant="primary"
                    onClick={handleSave}
                    loading={isLoading}
                    disabled={isLoading}
                  >
                    Save & Sync
                  </Button>
                </InlineStack>
              </BlockStack>
            </Card>

            {/* Audit Logs */}
            <Card padding="0">
              <Box padding="400">
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h2">
                    MongoDB Audit History
                  </Text>
                  <Text variant="bodyMd" as="p" tone="subdued">
                    A list of past announcements updated on this store (audit trail stored in MongoDB).
                  </Text>
                </BlockStack>
              </Box>
              <Divider />
              {history.length === 0 ? (
                <Box padding="500">
                  <div style={{ textAlign: "center" }}>
                    <Text variant="bodyMd" tone="subdued" as="p">
                      No history logs found. Create your first announcement above!
                    </Text>
                  </div>
                </Box>
              ) : (
                <IndexTable
                  resourceName={resourceName}
                  itemCount={history.length}
                  headings={[
                    { title: "Announcement Text" },
                    { title: "Saved At" },
                  ]}
                  selectable={false}
                >
                  {rowMarkup}
                </IndexTable>
              )}
            </Card>
          </BlockStack>
        </Layout.Section>

        {/* Live Preview Column */}
        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Live Preview
              </Text>
              <Text variant="bodyMd" as="p" tone="subdued">
                This is a visual preview of how the announcement banner will float on your storefront.
              </Text>
              
              <div
                style={{
                  background: "#1a1a1a",
                  color: "#ffffff",
                  padding: "16px",
                  borderRadius: "8px",
                  textAlign: "center",
                  fontWeight: "600",
                  fontSize: "14px",
                  border: "1px solid #333",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  minHeight: "50px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.3s ease",
                }}
              >
                {announcementText?.trim() ? (
                  announcementText
                ) : (
                  <span style={{ color: "#666", fontStyle: "italic" }}>
                    Banner Hidden (No text set)
                  </span>
                )}
              </div>
              
              <Text variant="bodySm" tone="subdued" as="p">
                * Note: Make sure to enable the App Embed Block in your theme customizer to display it live.
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
