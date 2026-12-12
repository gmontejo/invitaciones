import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  buildSignatureManifest,
  fromMercadoPagoAmount,
  mapPaymentStatus,
  toMercadoPagoAmount,
  verifyWebhookSignature,
} from "@/payments/mercadopago-core";

const SECRET = "clave-secreta-de-prueba";

function sign(manifest: string, secret = SECRET) {
  return createHmac("sha256", secret).update(manifest).digest("hex");
}

describe("buildSignatureManifest", () => {
  it("arma el manifiesto con el formato de la documentación", () => {
    expect(buildSignatureManifest("123456", "req-1", "1742505638683")).toBe(
      "id:123456;request-id:req-1;ts:1742505638683;",
    );
  });

  it("pasa a minúsculas un data.id alfanumérico", () => {
    expect(buildSignatureManifest("ABC123", "req-1", "1")).toBe("id:abc123;request-id:req-1;ts:1;");
  });

  it("omite las partes que faltan", () => {
    expect(buildSignatureManifest(null, null, "1")).toBe("ts:1;");
  });
});

describe("verifyWebhookSignature", () => {
  const ts = "1742505638683";
  const manifest = `id:987;request-id:req-9;ts:${ts};`;

  it("acepta una firma hecha con nuestra clave", () => {
    expect(
      verifyWebhookSignature({
        xSignature: `ts=${ts},v1=${sign(manifest)}`,
        xRequestId: "req-9",
        dataId: "987",
        secret: SECRET,
      }),
    ).toBe(true);
  });

  it("tolera espacios en el header", () => {
    expect(
      verifyWebhookSignature({
        xSignature: `ts=${ts}, v1=${sign(manifest)}`,
        xRequestId: "req-9",
        dataId: "987",
        secret: SECRET,
      }),
    ).toBe(true);
  });

  it("rechaza una firma hecha con otra clave", () => {
    expect(
      verifyWebhookSignature({
        xSignature: `ts=${ts},v1=${sign(manifest, "otra-clave")}`,
        xRequestId: "req-9",
        dataId: "987",
        secret: SECRET,
      }),
    ).toBe(false);
  });

  it("rechaza si cambiaron el ID del pago", () => {
    // Firmar un aviso y reusarlo para otro pago no sirve.
    expect(
      verifyWebhookSignature({
        xSignature: `ts=${ts},v1=${sign(manifest)}`,
        xRequestId: "req-9",
        dataId: "111",
        secret: SECRET,
      }),
    ).toBe(false);
  });

  it("rechaza sin header o sin clave configurada", () => {
    expect(
      verifyWebhookSignature({ xSignature: null, xRequestId: "r", dataId: "1", secret: SECRET }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        xSignature: `ts=${ts},v1=${sign(manifest)}`,
        xRequestId: "req-9",
        dataId: "987",
        secret: "",
      }),
    ).toBe(false);
  });

  it("rechaza un header mal formado", () => {
    expect(
      verifyWebhookSignature({ xSignature: "basura", xRequestId: "r", dataId: "1", secret: SECRET }),
    ).toBe(false);
  });
});

describe("mapPaymentStatus", () => {
  it("traduce los estados de MP a los nuestros", () => {
    expect(mapPaymentStatus("approved")).toBe("approved");
    expect(mapPaymentStatus("rejected")).toBe("rejected");
    expect(mapPaymentStatus("cancelled")).toBe("rejected");
    expect(mapPaymentStatus("refunded")).toBe("refunded");
    expect(mapPaymentStatus("charged_back")).toBe("refunded");
    expect(mapPaymentStatus("in_process")).toBe("pending");
  });
});

describe("montos", () => {
  it("convierte centavos a pesos y vuelta sin perder centavos", () => {
    expect(toMercadoPagoAmount(1440000)).toBe(14400);
    expect(toMercadoPagoAmount(1440050)).toBe(14400.5);
    expect(fromMercadoPagoAmount(14400.5)).toBe(1440050);
    // 0.1 + 0.2 en float no es 0.3: el redondeo lo salva.
    expect(fromMercadoPagoAmount(0.1 + 0.2)).toBe(30);
  });
});
