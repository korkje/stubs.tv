import type { Polar } from "./polar-sdk";

/** Creates a Polar checkout for a signed-in user and returns its URL. */
export async function createCheckout(
  polar: Polar,
  {
    products,
    userId,
    email,
    successUrl,
  }: {
    products: string[];
    userId: string;
    email: string | undefined;
    successUrl: string;
  }
): Promise<string> {
  const base = {
    products,
    // The trial is ours, before checkout and without a card (ADR-0027). The
    // annual product still carries Polar's own free month, which would come
    // on top of it, so checkouts say no.
    allow_trial: false,
    external_customer_id: userId,
    success_url: successUrl,
  };
  try {
    // The email prefills the checkout page — one field fewer for a real
    // customer to type. The mapping never depends on it:
    // external_customer_id alone ties webhook events back to the user.
    return (await polar.checkouts.create({ ...base, customer_email: email }))
      .url;
  } catch {
    // Polar hard-rejects undeliverable domains at create time, which all
    // seeded test accounts have (@stubs.local, @example.com). Retry
    // without the prefill; Polar collects the email on the page instead.
    return (await polar.checkouts.create(base)).url;
  }
}
