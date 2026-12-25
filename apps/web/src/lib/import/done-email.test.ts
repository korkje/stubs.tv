import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendEmail } = vi.hoisted(() => ({ sendEmail: vi.fn() }));
vi.mock("server-only", () => ({}));
// The alias only resolves in the app.
vi.mock("@/lib/email", () => ({ canEmail: () => true, sendEmail }));

import { sendDoneEmails } from "./done-email";

/** Just enough of the database: jobs that want an email, and no rows. */
function fakeService(wanted: Map<number, boolean>) {
  const from = (table: string) => {
    let set: boolean | null = null;
    let id = 0;
    const query = {
      select: () => query,
      update: (values: { email_when_done: boolean }) => {
        set = values.email_when_done;
        return query;
      },
      eq: (column: string, value: number) => {
        if (column === "id") id = value;
        return query;
      },
      in: () => query,
      gt: () => query,
      order: () => query,
      limit: () => query,
      then: (resolve: (result: unknown) => void) => {
        if (table !== "import_jobs") return resolve({ count: 0, error: null });
        if (set === null)
          return resolve({
            data: [...wanted]
              .filter(([, asked]) => asked)
              .map(([id]) => ({
                id,
                kind: "inbox",
                source: "A",
                user_id: "u",
              })),
            error: null,
          });
        const changes = wanted.get(id) !== set;
        if (changes) wanted.set(id, set);
        resolve({ data: changes ? [{ id }] : [], error: null });
      },
    };
    return query;
  };
  const getUserById = async () => ({
    data: { user: { email: "someone@example.com" } },
    error: null,
  });
  return { from, auth: { admin: { getUserById } } } as unknown as Parameters<
    typeof sendDoneEmails
  >[0];
}

describe("emails about finished imports", () => {
  beforeEach(() => sendEmail.mockReset());

  it("sends each once", async () => {
    sendEmail.mockResolvedValue("sent");
    const wanted = new Map([
      [1, true],
      [2, true],
    ]);
    const service = fakeService(wanted);
    const runs = await Promise.all([
      sendDoneEmails(service),
      sendDoneEmails(service),
    ]);
    expect(runs[0] + runs[1]).toBe(2);
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it("keeps the wish when a limit is spent, and stops there", async () => {
    sendEmail.mockResolvedValue("later");
    const wanted = new Map([
      [1, true],
      [2, true],
    ]);
    expect(await sendDoneEmails(fakeService(wanted))).toBe(0);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect([...wanted.values()]).toEqual([true, true]);
  });

  it("drops it when it would fail again", async () => {
    sendEmail.mockResolvedValue("failed");
    const wanted = new Map([[1, true]]);
    await sendDoneEmails(fakeService(wanted));
    expect(wanted.get(1)).toBe(false);
  });
});
