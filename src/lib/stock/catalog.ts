export type FieldSpec = {
  key: string;
  label: string;
  type?:
    | "text"
    | "number"
    | "date"
    | "datetime"
    | "email"
    | "textarea"
    | "boolean"
    | "select"
    | "multiselect";
  required?: boolean;
  options?: readonly string[];
  reference?: string;
  default?: string | number | boolean;
};
export type MasterSpec = {
  title: string;
  table: string;
  fields: FieldSpec[];
  archive?: string;
  financial?: boolean;
};
const text = (key: string, label: string, required = false): FieldSpec => ({
  key,
  label,
  required,
});
const number = (
  key: string,
  label: string,
  required = true,
  value = 0,
): FieldSpec => ({ key, label, required, type: "number", default: value });
const ref = (
  key: string,
  label: string,
  reference: string,
  required = false,
): FieldSpec => ({ key, label, reference, required, type: "select" });
const select = (
  key: string,
  label: string,
  options: readonly string[],
): FieldSpec => ({
  key,
  label,
  options,
  type: "select",
  required: true,
  default: options[0],
});
const active: FieldSpec = {
  key: "active",
  label: "Active",
  type: "boolean",
  default: true,
};
export const MASTERS: Record<string, MasterSpec> = {
  products: {
    title: "Products",
    table: "Product",
    archive: "active",
    fields: [
      text("productName", "Product name", true),
      text("productSku", "SKU", true),
      select("goodsType", "Product type", ["Goods", "Service"]),
      select("productType", "Classification", [
        "Raw Material",
        "Component",
        "Semi-Finished Product",
        "Finished Good",
        "Packaging Material",
        "Consumable",
        "Other",
      ]),
      ref("categoryId", "Category", "categories", true),
      ref("uomId", "Inventory UoM", "uom", true),
      ref("purchaseUomId", "Purchase UoM", "uom"),
      {
        key: "taxIds",
        label: "Sales / purchase taxes",
        type: "multiselect",
        reference: "taxes",
      },
      text("barcode", "Barcode"),
      number("cost", "Cost"),
      number("salesPrice", "Sales price"),
      number("weight", "Weight (kg)"),
      number("volume", "Volume (m³)"),
      select("tracking", "Tracking", ["None", "Lot", "Serial"]),
      text("supplier", "Supplier"),
      {
        key: "canManufacture",
        label: "Can be manufactured",
        type: "boolean",
        default: false,
      },
      {
        key: "canSubcontract",
        label: "Can be subcontracted",
        type: "boolean",
        default: false,
      },
      {
        key: "canBeComponent",
        label: "Can be a BOM component",
        type: "boolean",
        default: true,
      },
      number("purchaseLeadDays", "Purchase lead time (days)", true, 0),
      text("supplierReference", "Supplier reference"),
      {
        key: "salesEnabled",
        label: "Sales enabled",
        type: "boolean",
        default: true,
      },
      {
        key: "purchaseEnabled",
        label: "Purchase enabled",
        type: "boolean",
        default: true,
      },
      text("imageUrl", "Image URL"),
      { key: "notes", label: "Internal notes", type: "textarea" },
      active,
    ],
  },
  variants: {
    title: "Product variants",
    table: "Product",
    archive: "active",
    fields: [
      ref("templateId", "Product template", "products", true),
      text("productName", "Variant name", true),
      text("productSku", "Variant SKU", true),
      text("attributes", "Attributes (e.g. Colour: Black, Size: Large)", true),
      ref("categoryId", "Category", "categories", true),
      ref("uomId", "Inventory UoM", "uom", true),
      select("productType", "Classification", [
        "Finished Good",
        "Raw Material",
        "Component",
        "Other",
      ]),
      number("cost", "Cost"),
      number("salesPrice", "Sales price"),
      text("barcode", "Barcode"),
      select("tracking", "Tracking", ["None", "Lot", "Serial"]),
      text("imageUrl", "Product image"),
      {
        key: "taxIds",
        label: "Sales / purchase taxes",
        type: "multiselect",
        reference: "taxes",
      },
      active,
    ],
  },
  categories: {
    title: "Product categories",
    table: "ProductCategory",
    archive: "active",
    fields: [
      text("categoryName", "Category name", true),
      text("code", "Code", true),
      ref("parentId", "Parent category", "categories"),
      text("description", "Description"),
      select("costingMethod", "Costing method", [
        "Standard Cost",
        "FIFO",
        "AVCO",
      ]),
      select("valuationMethod", "Valuation method", ["Manual", "Automated"]),
      active,
    ],
  },
  uom: {
    title: "Units of measure",
    table: "UnitOfMeasure",
    archive: "active",
    fields: [
      text("uomName", "Unit name", true),
      text("uomCode", "Code", true),
      select("category", "Measurement category", [
        "Units",
        "Weight",
        "Volume",
        "Length",
        "Time",
      ]),
      ref("referenceId", "Reference unit", "uom"),
      number("conversionFactor", "Factor to reference", true, 1),
      number("rounding", "Rounding precision", true, 0.001),
      active,
    ],
  },
  warehouses: {
    title: "Warehouses",
    table: "Warehouse",
    archive: "status",
    fields: [
      text("warehouseName", "Warehouse name", true),
      text("warehouseCode", "Warehouse code", true),
      text("companyName", "Company", true),
      text("address", "Address", true),
      text("city", "City", true),
      text("province", "Province", true),
      text("district", "District", true),
      text("postalCode", "Postal code", true),
      text("contactPerson", "Contact person"),
      text("contactNumber", "Contact number"),
      { key: "contactEmail", label: "Email", type: "email" },
      text("storageCapacity", "Storage capacity"),
      select("status", "Status", ["Active", "Inactive"]),
      text("remarks", "Remarks"),
    ],
  },
  locations: {
    title: "Storage locations",
    table: "StockLocation",
    archive: "active",
    fields: [
      text("locationName", "Location name", true),
      text("code", "Location code", true),
      ref("warehouseId", "Warehouse", "warehouses", true),
      ref("parentId", "Parent location", "locations"),
      select("locationType", "Location type", [
        "Internal",
        "Vendor",
        "Customer",
        "Production",
        "Inventory Loss",
        "Transit",
        "View",
      ]),
      number("capacity", "Capacity", true),
      ref("capacityUomId", "Capacity UoM", "uom"),
      active,
    ],
  },
  lots: {
    title: "Lots and serial numbers",
    table: "InventoryLot",
    archive: "active",
    fields: [
      text("number", "Lot / serial number", true),
      ref("productId", "Product", "products", true),
      select("kind", "Tracking type", ["Lot", "Serial"]),
      text("supplier", "Supplier"),
      text("receiptReference", "Receipt reference"),
      ...(
        [
          "manufacturingDate",
          "expirationDate",
          "bestBeforeDate",
          "removalDate",
          "alertDate",
        ] as const
      ).map((key) => ({
        key,
        label: key.replace(/([A-Z])/g, " $1"),
        type: "date" as const,
      })),
      text("remarks", "Remarks"),
      active,
    ],
  },
  "reordering-rules": {
    title: "Reordering rules",
    table: "InventoryReorderRule",
    archive: "active",
    fields: [
      ref("productId", "Product", "products", true),
      ref("locationId", "Location", "locations", true),
      number("minQty", "Minimum quantity"),
      number("maxQty", "Maximum quantity"),
      number("multipleQty", "Order multiple", true, 1),
      text("vendor", "Preferred vendor"),
      select("route", "Procurement route", [
        "Buy",
        "Manufacture",
        "Replenish from Another Warehouse",
      ]),
      number("leadDays", "Lead time (days)"),
      active,
    ],
  },
  routes: {
    title: "Inventory routes",
    table: "InventoryRoute",
    archive: "active",
    fields: [
      text("name", "Route name", true),
      text("code", "Route code", true),
      text("description", "Description"),
      ref("productId", "Product", "products"),
      ref("categoryId", "Category", "categories"),
      ref("warehouseId", "Warehouse", "warehouses"),
      active,
    ],
  },
  "route-rules": {
    title: "Route rules",
    table: "InventoryRouteRule",
    fields: [
      ref("routeId", "Route", "routes", true),
      text("name", "Rule name", true),
      select("action", "Action", [
        "Pull From",
        "Push To",
        "Pull and Push",
        "Procurement",
      ]),
      ref("sourceId", "Source location", "locations", true),
      ref("destinationId", "Destination location", "locations", true),
      select("procurementMethod", "Procurement method", ["Stock", "Order"]),
      number("sequence", "Sequence", true, 10),
      select("operationType", "Operation type", [
        "Receipt",
        "Transfer",
        "Delivery",
      ]),
    ],
  },
  packaging: {
    title: "Product packaging",
    table: "InventoryPackaging",
    archive: "active",
    fields: [
      text("name", "Packaging name", true),
      ref("productId", "Product", "products", true),
      number("quantity", "Units per package", true, 1),
      text("barcode", "Barcode"),
      active,
    ],
  },
  packages: {
    title: "Warehouse packages",
    table: "InventoryPackage",
    archive: "active",
    fields: [
      text("reference", "Package reference", true),
      select("type", "Package type", [
        "Box",
        "Pallet",
        "Container",
        "Bag",
        "Other",
      ]),
      ref("locationId", "Current location", "locations", true),
      text("barcode", "Barcode"),
      active,
    ],
  },
  batches: {
    title: "Batch, wave and cluster transfers",
    table: "InventoryBatch",
    fields: [
      text("reference", "Batch reference", true),
      select("type", "Picking type", ["Batch", "Wave", "Cluster"]),
      {
        key: "scheduledDate",
        label: "Scheduled date",
        type: "date",
        required: true,
      },
      ref("responsibleId", "Assigned user", "users"),
    ],
  },
  "landed-costs": {
    title: "Landed costs",
    table: "InventoryLandedCost",
    financial: true,
    fields: [
      text("reference", "Reference", true),
      ref("receiptId", "Completed receipt", "receipts", true),
      text("expenseType", "Expense type", true),
      number("amount", "Additional expense", true, 1),
      text("currency", "Currency", true),
      select("method", "Allocation method", [
        "Equal",
        "By Quantity",
        "By Current Cost",
        "By Weight",
        "By Volume",
      ]),
    ],
  },
  taxes: {
    title: "Taxes",
    table: "Tax",
    fields: [
      text("taxName", "Tax name", true),
      number("taxRate", "Tax rate (%)"),
      select("taxType", "Tax type", ["Sales", "Purchase"]),
    ],
  },
  "operation-types": {
    title: "Operation types",
    table: "InventoryOperationType",
    archive: "active",
    fields: [
      text("name", "Operation name", true),
      text("code", "Code", true),
      select("operation", "Operation", [
        "Receipt",
        "Transfer",
        "Delivery",
        "Adjustment",
        "Scrap",
        "Consumption",
        "Production",
        "Dropship",
      ]),
      ref("sourceId", "Default source", "locations"),
      ref("destinationId", "Default destination", "locations"),
      active,
    ],
  },
  settings: {
    title: "Inventory settings",
    table: "InventorySetting",
    fields: [
      select("key", "Setting", [
        "removalStrategy",
        "expirationPolicy",
        "receiptTolerancePercent",
        "deliveryTolerancePercent",
        "barcodePattern",
        "currency",
      ]),
      text("value", "Value", true),
    ],
  },
};
export const SECTIONS = [
  {
    group: "Overview",
    items: [
      ["overview", "Inventory overview"],
      ["stock", "Stock overview"],
    ],
  },
  {
    group: "Products",
    items: [
      ["products", "Products"],
      ["variants", "Variants"],
      ["categories", "Categories"],
      ["uom", "Units of measure"],
    ],
  },
  {
    group: "Warehouses",
    items: [
      ["warehouses", "Warehouses"],
      ["locations", "Locations"],
      ["routes", "Routes"],
      ["route-rules", "Route rules"],
    ],
  },
  {
    group: "Operations",
    items: [
      ["receipts", "Receipts"],
      ["transfers", "Internal transfers"],
      ["deliveries", "Deliveries"],
      ["adjustments", "Adjustments"],
      ["scrap", "Scrap"],
      ["batches", "Batch / wave transfers"],
      ["barcode", "Barcode operations"],
    ],
  },
  {
    group: "Inventory control",
    items: [
      ["reservations", "Reservations"],
      ["history", "Movement history"],
      ["reordering-rules", "Reordering rules"],
      ["replenishment", "Replenishment requests"],
    ],
  },
  {
    group: "Traceability",
    items: [
      ["lots", "Lots / serials"],
      ["expiration", "Expiration"],
      ["packaging", "Product packaging"],
      ["packages", "Packages"],
      ["consignment", "Consignment"],
      ["dropshipping", "Dropshipping"],
    ],
  },
  {
    group: "Reporting",
    items: [
      ["valuation", "Inventory valuation"],
      ["landed-costs", "Landed costs"],
      ["reports", "Reports"],
      ["audit", "Inventory audit trail"],
      ["taxes", "Taxes"],
      ["operation-types", "Operation types"],
      ["integrations", "Integration outbox"],
      ["settings", "Configuration"],
    ],
  },
] as const;
export const OPERATION_SECTIONS: Record<string, string> = {
  receipts: "Receipt",
  transfers: "Transfer",
  deliveries: "Delivery",
  adjustments: "Adjustment",
  scrap: "Scrap",
  dropshipping: "Dropship",
};

export const REPORT_OPTIONS = [
  { value: "stock", label: "Stock report" },
  { value: "forecast", label: "Forecasted stock" },
  { value: "warehouse", label: "Stock by warehouse" },
  { value: "location", label: "Stock by location" },
  { value: "movements", label: "Stock movement history" },
  { value: "valuation", label: "Inventory valuation", financial: true },
  { value: "valuation-history", label: "Valuation history", financial: true },
  { value: "traceability", label: "Lot / serial report" },
  { value: "adjustments", label: "Inventory adjustments" },
  { value: "accuracy", label: "Stock count accuracy" },
  { value: "scrap", label: "Scrap report" },
  { value: "scrap-rate", label: "Scrap share of outbound stock (90 days)" },
  { value: "consumption", label: "Material consumption" },
  { value: "expiration", label: "Expiration report" },
  { value: "replenishment", label: "Replenishment report" },
  { value: "dead-stock", label: "Dead stock (no usage in 90 days)" },
  {
    value: "slow-moving",
    label: "Slow moving stock (usage below 10% in 90 days)",
  },
  { value: "turnover", label: "Inventory turnover (90 days)", financial: true },
] satisfies { value: string; label: string; financial?: boolean }[];
