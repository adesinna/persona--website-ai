// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import ChatWidget from "@/components/ChatWidget";

/** The greeting paragraph (its "Rick Sanchez" is bold, so the text spans several elements). */
const GREETING = (_: string, el: Element | null) =>
  el?.tagName === "P" && /I.m Rick Sanchez, Emmanuel.s AI assistant/.test(el.textContent ?? "");

/** A streamed text response the test pushes chunks into. */
function controllableStream() {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
  return {
    response: new Response(body, { status: 200 }),
    push: async (text: string) => act(async () => controller.enqueue(encoder.encode(text))),
    end: async () => act(async () => controller.close()),
  };
}
const textResponse = (text: string) => new Response(text, { status: 200 });

let fetchMock: Mock;
const sentBodies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState(null, "", "/");
});

const dialog = () => screen.getByRole("dialog", { hidden: true });
const input = () => screen.getByRole("textbox", { name: "Your message", hidden: true });
const sendButton = () => screen.getByRole("button", { name: "Send", hidden: true });

async function openChat() {
  const user = userEvent.setup();
  render(<ChatWidget />);
  await user.click(screen.getByRole("button", { name: "Chat with Rick Sanchez" }));
  return user;
}

describe("opening and closing", () => {
  it("starts closed, with the launcher visible", () => {
    render(<ChatWidget />);
    const launcher = screen.getByRole("button", { name: "Chat with Rick Sanchez" });
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(launcher).toHaveAttribute("aria-controls", "rick-chat");
    expect(dialog()).toHaveAttribute("aria-hidden", "true");
    expect(dialog()).not.toHaveClass("is-open");
  });

  it("opens from the launcher and focuses the input", async () => {
    await openChat();
    expect(dialog()).toHaveAttribute("aria-hidden", "false");
    expect(dialog()).toHaveClass("is-open");
    expect(screen.getByRole("button", { name: "Chat with Rick Sanchez", hidden: true })).toHaveClass("is-hidden");
    await vi.waitFor(() => expect(input()).toHaveFocus());
  });

  it("closes with the close button and with Escape", async () => {
    const user = await openChat();
    await user.click(screen.getByRole("button", { name: "Close chat" }));
    expect(dialog()).toHaveAttribute("aria-hidden", "true");

    await user.click(screen.getByRole("button", { name: "Chat with Rick Sanchez" }));
    await user.keyboard("{Escape}");
    expect(dialog()).toHaveAttribute("aria-hidden", "true");
  });

  it("opens when the page loads with #ask-rick, then clears the hash", () => {
    window.history.replaceState(null, "", "/?ref=cv#ask-rick");
    render(<ChatWidget />);
    expect(dialog()).toHaveAttribute("aria-hidden", "false");
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?ref=cv");
  });

  it("opens when a link to #ask-rick is followed", () => {
    render(<ChatWidget />);
    act(() => {
      window.history.replaceState(null, "", "/#ask-rick");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(dialog()).toHaveAttribute("aria-hidden", "false");
  });

  it("ignores other hashes", () => {
    window.history.replaceState(null, "", "/#journey");
    render(<ChatWidget />);
    expect(dialog()).toHaveAttribute("aria-hidden", "true");
  });
});

describe("first view", () => {
  it("shows the greeting and suggestions, with New chat disabled", async () => {
    await openChat();
    expect(screen.getByText(GREETING)).toBeInTheDocument();
    for (const s of ["What does Emmanuel do at Google?", "Summarize his career journey", "What's his Kubernetes experience?", "Which certifications does he hold?"]) {
      expect(screen.getByRole("button", { name: s })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: /New chat/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Start a new chat/ })).not.toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it("caps the input at 1000 characters, matching the server", async () => {
    await openChat();
    expect(input()).toHaveAttribute("maxLength", "1000");
  });
});

describe("sending messages", () => {
  it("sends a suggestion without the greeting and streams the reply", async () => {
    const stream = controllableStream();
    fetchMock.mockResolvedValue(stream.response);
    const user = await openChat();

    await user.click(screen.getByRole("button", { name: "Which certifications does he hold?" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({ method: "POST", headers: { "Content-Type": "application/json" } })
    );
    expect(sentBodies()[0]).toEqual({ messages: [{ role: "user", content: "Which certifications does he hold?" }] });
    expect(screen.queryByRole("button", { name: "Summarize his career journey" })).not.toBeInTheDocument();

    // Waiting for the first token: typing indicator, send disabled.
    expect(screen.getByLabelText("Rick is typing")).toBeInTheDocument();
    await user.type(input(), "next question");
    expect(sendButton()).toBeDisabled();

    await stream.push("He holds ");
    expect(screen.queryByLabelText("Rick is typing")).not.toBeInTheDocument();
    expect(screen.getByText("He holds")).toBeInTheDocument();

    await stream.push("**four** certifications.");
    await stream.end();
    expect(screen.getByText("four").tagName).toBe("STRONG");
    expect(sendButton()).toBeEnabled();
    expect(screen.getByRole("button", { name: /Start a new chat/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /New chat/ })).toBeEnabled();
  });

  it("sends on Enter, adds a line on Shift+Enter, and keeps the whole conversation", async () => {
    fetchMock.mockResolvedValueOnce(textResponse("He's an SRE at Google.")).mockResolvedValueOnce(textResponse("Since Feb 2026."));
    const user = await openChat();

    await user.type(input(), "Where does he work?{Shift>}{Enter}{/Shift}Please be brief");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(input()).toHaveValue("Where does he work?\nPlease be brief");

    await user.keyboard("{Enter}");
    expect(input()).toHaveValue("");
    expect(await screen.findByText("He's an SRE at Google.")).toBeInTheDocument();

    await user.type(input(), "  Since when?  ");
    await user.click(sendButton());
    expect(await screen.findByText("Since Feb 2026.")).toBeInTheDocument();

    expect(sentBodies()[1]).toEqual({
      messages: [
        { role: "user", content: "Where does he work?\nPlease be brief" },
        { role: "assistant", content: "He's an SRE at Google." },
        { role: "user", content: "Since when?" },
      ],
    });
  });

  it("does not send blank messages", async () => {
    const user = await openChat();
    await user.type(input(), "   {Enter}");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sendButton()).toBeDisabled();
  });

  it("shows visitor messages as plain text, never as HTML or markdown", async () => {
    fetchMock.mockResolvedValue(textResponse("ok"));
    const user = await openChat();
    const nasty = `<img src=x onerror="alert(1)"> **not bold** https://evil.example`;
    await user.type(input(), `${nasty}{Enter}`);

    const bubble = await screen.findByText(nasty);
    expect(bubble.tagName).toBe("P");
    expect(within(dialog()).queryByRole("img")).not.toBeInTheDocument();
    expect(bubble.querySelector("strong, a")).toBeNull();
  });
});

describe("rendering Rick's replies", () => {
  async function reply(text: string) {
    fetchMock.mockResolvedValue(textResponse(text));
    const user = await openChat();
    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    await screen.findByRole("button", { name: /Start a new chat/ }); // shown once the reply has finished
    const bubbles = dialog().querySelectorAll<HTMLElement>(".msg--assistant .msg__bubble");
    expect(bubbles).toHaveLength(2); // greeting + reply
    return bubbles[1];
  }

  it("turns URLs into safe external links with short labels", async () => {
    const bubble = await reply("See https://www.linkedin.com/in/emmanuel-sina/ for more.");
    const link = within(bubble).getByRole("link", { name: "linkedin.com/in/emmanuel-sina/" });
    expect(link).toHaveAttribute("href", "https://www.linkedin.com/in/emmanuel-sina/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("turns emails into mailto links without a trailing full stop", async () => {
    const bubble = await reply("Email him at sinaemmanuelca@gmail.com.");
    const link = within(bubble).getByRole("link", { name: "sinaemmanuelca@gmail.com." });
    expect(link).toHaveAttribute("href", "mailto:sinaemmanuelca@gmail.com");
  });

  it("renders bullet and numbered lists, paragraphs, and strips headings", async () => {
    const bubble = await reply("## Highlights\nHis roles:\n- **Google** SRE\n* TD Bank\n• CostOptix\n\n1. CKA\n2) CKAD\nThat's all.");
    expect(within(bubble).queryByText(/##/)).not.toBeInTheDocument();
    expect(within(bubble).getByText("Highlights").tagName).toBe("P");

    const lists = bubble.querySelectorAll("ul");
    expect(lists).toHaveLength(2);
    expect([...lists[0].querySelectorAll("li")].map((li) => li.textContent)).toEqual(["Google SRE", "TD Bank", "CostOptix"]);
    expect(lists[0].querySelector("strong")?.textContent).toBe("Google");
    expect([...lists[1].querySelectorAll("li")].map((li) => li.textContent)).toEqual(["CKA", "CKAD"]);
    expect([...bubble.querySelectorAll(":scope > p")].map((p) => p.textContent)).toEqual(["Highlights", "His roles:", "That's all."]);
  });

  it("escapes HTML in replies", async () => {
    const bubble = await reply(`<script>alert(1)</script><b>hi</b>`);
    expect(bubble.querySelector("script, b")).toBeNull();
    expect(bubble).toHaveTextContent("<script>alert(1)</script><b>hi</b>");
  });
});

describe("errors", () => {
  async function askOnce() {
    const user = await openChat();
    await user.click(screen.getByRole("button", { name: "What does Emmanuel do at Google?" }));
    return user;
  }

  it("shows the server's error message", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Rick is a little busy right now." }, { status: 503 }));
    await askOnce();
    expect(await screen.findByText("Rick is a little busy right now.")).toBeInTheDocument();
    expect(sendButton()).toBeDisabled(); // empty input
    expect(screen.getByRole("button", { name: /Start a new chat/ })).toBeInTheDocument();
  });

  it("shows a generic error when the error body isn't JSON", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));
    await askOnce();
    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
  });

  it("asks to rephrase when the reply is empty", async () => {
    fetchMock.mockResolvedValue(textResponse("  \n "));
    await askOnce();
    expect(await screen.findByText("Hmm, I came up empty on that one. Could you try rephrasing?")).toBeInTheDocument();
  });

  it("reports a lost connection", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await askOnce();
    expect(await screen.findByText("Connection lost. Please try again.")).toBeInTheDocument();
  });
});

describe("new chat", () => {
  it("cancels the request in flight and returns to the greeting", async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url, init: RequestInit) => {
      signal = init.signal!;
      return new Promise((_, reject) => signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))));
    });
    const user = await openChat();
    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    expect(screen.getByText("Summarize his career journey")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /New chat/ }));

    expect(signal?.aborted).toBe(true);
    expect(screen.queryByText("Connection lost. Please try again.")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Rick is typing")).not.toBeInTheDocument();
    expect(screen.getByText(GREETING)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Summarize his career journey" })).toBeInTheDocument();
    expect(input()).toHaveFocus();
  });

  it("lets an aborted request finish without touching the new chat", async () => {
    const first = controllableStream();
    const second = controllableStream();
    fetchMock.mockResolvedValueOnce(first.response).mockResolvedValueOnce(second.response);
    const user = await openChat();

    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    await first.push("Old answer");
    await user.click(screen.getByRole("button", { name: /New chat/ }));
    await user.click(screen.getByRole("button", { name: "Which certifications does he hold?" }));

    // The new request is still loading; the old one must not re-enable sending or clear the indicator.
    expect(screen.getByLabelText("Rick is typing")).toBeInTheDocument();
    expect(screen.queryByText("Old answer")).not.toBeInTheDocument();

    await second.push("Four.");
    await second.end();
    expect(screen.getByText("Four.")).toBeInTheDocument();
    expect(screen.queryByText("Old answer")).not.toBeInTheDocument();
  });

  it("is also offered at the end of a conversation", async () => {
    fetchMock.mockResolvedValue(textResponse("Done."));
    const user = await openChat();
    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    await user.click(await screen.findByRole("button", { name: /Start a new chat/ }));
    expect(screen.queryByText("Done.")).not.toBeInTheDocument();
    expect(screen.getByText(GREETING)).toBeInTheDocument();
  });

  it("aborts the request when the widget unmounts", async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url, init: RequestInit) => {
      signal = init.signal!;
      return new Promise(() => {});
    });
    const user = userEvent.setup();
    const { unmount } = render(<ChatWidget />);
    await user.click(screen.getByRole("button", { name: "Chat with Rick Sanchez" }));
    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    unmount();
    expect(signal?.aborted).toBe(true);
  });
});

describe("review fixes", () => {
  it("can't be tabbed into while closed, and hides the launcher from the keyboard while open (A1)", async () => {
    const user = userEvent.setup();
    render(<ChatWidget />);
    const launcher = screen.getByRole("button", { name: "Chat with Rick Sanchez" });
    expect(dialog()).toHaveAttribute("inert");
    expect(launcher).not.toHaveAttribute("inert");

    await user.click(launcher);
    expect(dialog()).not.toHaveAttribute("inert");
    expect(launcher).toHaveAttribute("inert");
  });

  it("is a modal dialog that keeps Tab inside it (A2)", async () => {
    const user = await openChat();
    expect(dialog()).toHaveAttribute("aria-modal", "true");

    const close = screen.getByRole("button", { name: "Close chat" });
    const lastSuggestion = screen.getByRole("button", { name: "Which certifications does he hold?" });
    // "New chat" and "Send" are disabled, so the first focusable item is Close and the last is the input.
    close.focus();
    await user.tab({ shift: true });
    expect(input()).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();

    lastSuggestion.focus();
    await user.tab();
    expect(input()).toHaveFocus();
  });

  it("gives focus back to the launcher when it closes (A2)", async () => {
    const user = await openChat();
    await user.click(screen.getByRole("button", { name: "Close chat" }));
    expect(screen.getByRole("button", { name: "Chat with Rick Sanchez" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Chat with Rick Sanchez" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Chat with Rick Sanchez" })).toHaveFocus();
  });

  it("doesn't steal focus on first load", () => {
    render(<ChatWidget />);
    expect(document.body).toHaveFocus();
  });

  it("announces the finished reply once, not every streamed token (A3)", async () => {
    const stream = controllableStream();
    fetchMock.mockResolvedValue(stream.response);
    const user = await openChat();
    const status = screen.getByRole("status", { hidden: true });
    expect(dialog().querySelector("[aria-live]")).toBe(status); // the only live region

    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    await stream.push("From maths ");
    expect(status).toBeEmptyDOMElement();
    await stream.push("to **Google**.");
    expect(status).toBeEmptyDOMElement();
    await stream.end();
    expect(status).toHaveTextContent("Rick: From maths to Google.");
  });

  it("builds a message sent right after New chat on the new conversation only (L4)", async () => {
    const old = controllableStream();
    fetchMock.mockResolvedValueOnce(old.response).mockResolvedValueOnce(textResponse("Fresh answer."));
    const user = await openChat();

    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    await old.push("Old ");
    await user.click(screen.getByRole("button", { name: /New chat/ }));
    await user.click(screen.getByRole("button", { name: "Which certifications does he hold?" }));

    expect(sentBodies()[1]).toEqual({ messages: [{ role: "user", content: "Which certifications does he hold?" }] });
    expect(await screen.findByText("Fresh answer.")).toBeInTheDocument();
  });

  it("ignores late text from a cancelled request (L4)", async () => {
    const old = controllableStream();
    const fresh = controllableStream();
    fetchMock.mockResolvedValueOnce(old.response).mockResolvedValueOnce(fresh.response);
    const user = await openChat();

    await user.click(screen.getByRole("button", { name: "Summarize his career journey" }));
    await old.push("Old answer ");
    await user.click(screen.getByRole("button", { name: /New chat/ }));
    await user.click(screen.getByRole("button", { name: "Which certifications does he hold?" }));

    // The old stream keeps going after it was cancelled: none of it may land in the new chat.
    await old.push("still talking");
    await old.end();
    expect(screen.queryByText(/still talking/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Rick is typing")).toBeInTheDocument(); // new request still loading
    expect(screen.getByText("Which certifications does he hold?")).toBeInTheDocument();

    await fresh.push("Four.");
    await fresh.end();
    expect(screen.getByText("Four.")).toBeInTheDocument();
    expect(sendButton()).toBeDisabled(); // empty input, but no longer loading
    await user.type(input(), "x");
    expect(sendButton()).toBeEnabled();
  });

  it("draws an original avatar inline instead of loading an image (N4, N5)", async () => {
    await openChat();
    expect(document.querySelector("img")).toBeNull();
    const avatars = document.querySelectorAll(".rick-avatar svg");
    expect(avatars.length).toBeGreaterThan(1);
    const ids = [...document.querySelectorAll(".rick-avatar linearGradient")].map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length); // each avatar's gradient has its own id
  });
});
