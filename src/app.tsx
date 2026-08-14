import {
  createCliRenderer,
  InputRenderable,
  RGBA,
  ScrollBoxRenderable,
  TextAttributes,
  type KeyEvent,
} from "@opentui/core";
import {
  render,
  useKeyboard,
  useRenderer,
  useTerminalDimensions,
} from "@opentui/solid";
import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
} from "solid-js";
import { createStore } from "solid-js/store";
import { mergePlan } from "./actions";
import { recordActionEvent } from "./audit";
import type { Config } from "./cli";
import { commands, filterCommands, type Command } from "./commands";
import type {
  ActionPlan,
  Check,
  PullRequest,
  Section,
  StackBranch,
  StackData,
  WorkspaceData,
} from "./domain";
import { executeActionPlan, loadWorkspace } from "./github";
import { describeStackContext } from "./stack";
import { theme, transparent } from "./theme";
import {
  initialWorkspaceState,
  type LoadPhase,
  type WorkspaceStatus,
} from "./workspace-state";

type Overlay = "none" | "palette" | "help" | "confirm";
type View = "inbox" | "detail" | "stack";
type ToastTone = "info" | "success" | "warning" | "error";

type ToastState = {
  message: string;
  tone: ToastTone;
  busy?: boolean;
};

type Store = {
  workspace?: WorkspaceData;
  selected: number;
  stackSelected: number;
  view: View;
  backView: "inbox" | "stack";
  section: Section;
  overlay: Overlay;
  status: WorkspaceStatus;
  phase: LoadPhase;
  repository?: string;
  error?: string;
  refreshing: boolean;
  paletteIndex: number;
  toast?: ToastState;
  action?: ActionPlan;
  actionRunning: boolean;
  actionError?: string;
};

const sectionLabels: Record<Section, string> = {
  overview: "Overview",
  conversation: "Conversation",
  files: "Changed files",
  checks: "Checks",
  review: "Review",
};

export async function runTUI(config: Config): Promise<void> {
  const renderer = await createCliRenderer({
    targetFps: 60,
    exitOnCtrlC: false,
    useMouse: config.mouse,
    useKittyKeyboard: {},
    autoFocus: false,
    openConsoleOnError: false,
  });
  renderer.setBackgroundColor(theme.background);
  await render(() => <App config={config} />, renderer);
}

function App(props: { config: Config }) {
  const renderer = useRenderer();
  const dimensions = useTerminalDimensions();
  const initial = initialWorkspaceState(props.config);
  const [store, setStore] = createStore<Store>({
    ...initial,
    toast: { message: initial.toast, tone: "info", busy: true },
    selected: 0,
    stackSelected: 0,
    view: props.config.pullRequest ? "detail" : "inbox",
    backView: "inbox",
    section: "overview",
    overlay: "none",
    refreshing: false,
    paletteIndex: 0,
    actionRunning: false,
  });
  const [query, setQuery] = createSignal("");
  let paletteInput: InputRenderable | undefined;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  const selected = createMemo(
    () => store.workspace?.pullRequests[store.selected],
  );
  const stack = createMemo(() => {
    const context = store.workspace?.stack;
    return context?.status === "ready" ? context.data : undefined;
  });
  const filtered = createMemo(() =>
    filterCommands(query()).slice(0, dimensions().height < 30 ? 7 : 9),
  );
  const dense = createMemo(() => dimensions().height < 29);
  const narrow = createMemo(() => dimensions().width < 96);
  const pageSize = createMemo(() =>
    Math.max(1, Math.floor((dimensions().height - 10) / (dense() ? 2 : 4))),
  );

  function showToast(
    message: string,
    tone: ToastTone = "info",
    options: { busy?: boolean; persist?: boolean } = {},
  ) {
    if (toastTimer) clearTimeout(toastTimer);
    setStore("toast", { message, tone, busy: options.busy });
    if (options.persist || options.busy) return;
    toastTimer = setTimeout(() => setStore("toast", undefined), 4_500);
  }

  function dismissToast() {
    if (toastTimer) clearTimeout(toastTimer);
    setStore("toast", undefined);
  }

  async function refresh(options: { announce?: boolean } = {}) {
    const announce = options.announce !== false;
    const startup = !store.workspace;
    if (startup) {
      setStore("status", "loading");
      setStore("phase", "repository");
      setStore("repository", props.config.repository);
      setStore("error", undefined);
      if (announce)
        showToast("Finding your GitHub workspace…", "info", { busy: true });
    } else if (announce) {
      showToast("Refreshing from GitHub…", "info", { busy: true });
    }
    setStore("refreshing", true);
    try {
      const workspace = await loadWorkspace(
        props.config.repository,
        props.config.pullRequest,
        (progress) => {
          setStore("phase", progress.phase);
          if (progress.repository) setStore("repository", progress.repository);
          if (announce)
            showToast(
              progress.phase === "repository"
                ? "Finding your GitHub workspace…"
                : progress.phase === "pullRequests"
                  ? "Loading pull requests…"
                  : "Checking stacked pull requests…",
              "info",
              { busy: true },
            );
        },
      );
      setStore("workspace", workspace);
      setStore("repository", workspace.repository);
      setStore("selected", 0);
      if (store.view === "stack" && workspace.stack?.status !== "ready")
        setStore("view", "inbox");
      setStore(
        "status",
        workspace.pullRequests.length === 0 ? "empty" : "ready",
      );
      setStore("error", undefined);
      if (announce)
        showToast(
          workspace.pullRequests.length === 0
            ? "You are all caught up"
            : `${workspace.pullRequests.length} open pull request${workspace.pullRequests.length === 1 ? "" : "s"}`,
          "success",
        );
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message.split("\n")[0] : String(error);
      if (store.workspace) {
        if (announce) showToast(`Refresh failed — ${message}`, "error");
      } else {
        setStore("status", "error");
        setStore("error", message);
        if (announce) showToast("Couldn't load GitHub", "error");
      }
      return false;
    } finally {
      setStore("refreshing", false);
    }
  }

  onMount(() => {
    void refresh();
  });

  onCleanup(() => {
    if (toastTimer) clearTimeout(toastTimer);
  });

  function openOverlay(overlay: Overlay) {
    setStore("overlay", overlay);
    if (overlay !== "palette") return;
    setQuery("");
    setStore("paletteIndex", 0);
    setTimeout(() => paletteInput?.focus(), 1);
  }

  function closeOverlay(message?: string) {
    if (store.actionRunning) return;
    paletteInput?.blur();
    setStore("overlay", "none");
    setStore("action", undefined);
    setStore("actionError", undefined);
    if (message) showToast(message);
  }

  function movePullRequest(direction: number, wrap = true) {
    const count = store.workspace?.pullRequests.length ?? 0;
    if (!count) return;
    setStore(
      "selected",
      wrap
        ? (store.selected + direction + count) % count
        : Math.max(0, Math.min(count - 1, store.selected + direction)),
    );
  }

  function openPullRequest(
    index = store.selected,
    backView: "inbox" | "stack" = "inbox",
  ) {
    if (!store.workspace?.pullRequests[index]) return;
    setStore("selected", index);
    setStore("section", "overview");
    setStore("backView", backView);
    setStore("view", "detail");
  }

  function openPullRequestByNumber(number: number) {
    const index =
      store.workspace?.pullRequests.findIndex(
        (pullRequest) => pullRequest.number === number,
      ) ?? -1;
    if (index < 0) {
      showToast(`PR #${number} is not open in the attention queue`, "warning");
      return;
    }
    openPullRequest(index, "stack");
  }

  function openStack() {
    const data = stack();
    if (!data) {
      const context = store.workspace?.stack;
      showToast(
        context
          ? describeStackContext(context)
          : "Stacked pull requests are unavailable in this workspace",
        "warning",
      );
      return false;
    }

    const branches = [...data.branches].reverse();
    const current = branches.findIndex((branch) => branch.isCurrent);
    setStore("stackSelected", current >= 0 ? current : 0);
    setStore("view", "stack");
    showToast(
      `${data.branches.length} branch${data.branches.length === 1 ? "" : "es"} stacked on ${data.trunk}`,
    );
    return true;
  }

  function moveStack(direction: number, wrap = true) {
    const count = stack()?.branches.length ?? 0;
    if (!count) return;
    setStore(
      "stackSelected",
      wrap
        ? (store.stackSelected + direction + count) % count
        : Math.max(0, Math.min(count - 1, store.stackSelected + direction)),
    );
  }

  function openSelectedStackPullRequest() {
    const branch = [...(stack()?.branches ?? [])].reverse()[
      store.stackSelected
    ];
    if (!branch?.pullRequest) {
      showToast(
        `${branch?.name ?? "This branch"} has no pull request`,
        "warning",
      );
      return;
    }
    openPullRequestByNumber(branch.pullRequest.number);
  }

  function showSection(section: Section) {
    if (!selected()) {
      showToast("No pull request selected", "warning");
      return;
    }
    if (store.view !== "detail")
      setStore("backView", store.view === "stack" ? "stack" : "inbox");
    setStore("view", "detail");
    setStore("section", section);
  }

  async function confirmAction() {
    const action = store.action;
    if (!action || store.actionRunning) return;

    setStore("actionRunning", true);
    setStore("actionError", undefined);
    showToast(`${action.title} is running…`, "info", {
      busy: true,
      persist: true,
    });
    try {
      await executeActionPlan(action);
      await recordActionEvent(action, "succeeded");
      setStore("actionRunning", false);
      setStore("overlay", "none");
      setStore("action", undefined);
      const refreshed = await refresh({ announce: false });
      showToast(
        refreshed
          ? `${action.title} completed`
          : `${action.title} completed, but the workspace could not refresh`,
        refreshed ? "success" : "warning",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await recordActionEvent(action, "failed");
      setStore("actionRunning", false);
      setStore("actionError", message);
      showToast(`${action.title} failed — ${message.split("\n")[0]}`, "error");
    }
  }

  function execute(command: Command) {
    if (command.section) {
      showSection(command.section);
      closeOverlay(`Opened ${command.title.toLowerCase()}`);
      return;
    }
    switch (command.id) {
      case "stack":
        paletteInput?.blur();
        if (openStack()) closeOverlay();
        else closeOverlay();
        return;
      case "merge": {
        const pullRequest = selected();
        if (!pullRequest) return;
        paletteInput?.blur();
        setStore("action", mergePlan(pullRequest));
        setStore("actionRunning", false);
        setStore("actionError", undefined);
        setStore("overlay", "confirm");
        return;
      }
      case "refresh":
        closeOverlay("Refreshing from GitHub…");
        void refresh();
        return;
      case "help":
        paletteInput?.blur();
        setStore("overlay", "help");
        return;
      case "quit":
        renderer.destroy();
        return;
    }
  }

  useKeyboard((key: KeyEvent) => {
    if (key.eventType === "release") return;
    if (key.ctrl && key.name === "c") return renderer.destroy();

    if (store.overlay === "palette") {
      if (key.name === "escape") {
        key.preventDefault();
        closeOverlay();
      } else if (key.name === "up" || (key.ctrl && key.name === "k")) {
        key.preventDefault();
        setStore("paletteIndex", Math.max(0, store.paletteIndex - 1));
      } else if (key.name === "down" || (key.ctrl && key.name === "j")) {
        key.preventDefault();
        setStore(
          "paletteIndex",
          Math.min(filtered().length - 1, store.paletteIndex + 1),
        );
      } else if (key.name === "return") {
        key.preventDefault();
        const command = filtered()[store.paletteIndex];
        if (command) execute(command);
      }
      return;
    }

    if (store.overlay === "help") {
      if (["escape", "q", "?"].includes(key.name)) closeOverlay();
      return;
    }

    if (store.overlay === "confirm") {
      if (store.actionRunning) return;
      if (["escape", "n", "q"].includes(key.name))
        closeOverlay("Cancelled — nothing changed");
      if (["return", "y"].includes(key.name)) void confirmAction();
      return;
    }

    if (key.name === "q") return renderer.destroy();
    if (store.status === "loading") return;
    if (store.status === "error") {
      if (key.name === "r" || (key.ctrl && key.name === "r"))
        return void refresh();
      if (key.name === "?") return openOverlay("help");
      return;
    }
    if (store.status === "empty") {
      if (key.name === "r" || (key.ctrl && key.name === "r"))
        return void refresh();
      if (key.name === "s") return void openStack();
      if (key.name === "?") return openOverlay("help");
      return;
    }

    if (key.ctrl && key.name === "p") return openOverlay("palette");
    if (key.ctrl && key.name === "r") return void refresh();
    if (key.name === "/") return openOverlay("palette");
    if (key.name === "?") return openOverlay("help");
    if (key.name === "s") return void openStack();

    if (store.view === "inbox") {
      if (["j", "down"].includes(key.name)) return movePullRequest(1);
      if (["k", "up"].includes(key.name)) return movePullRequest(-1);
      if (key.name === "pagedown") return movePullRequest(pageSize(), false);
      if (key.name === "pageup") return movePullRequest(-pageSize(), false);
      if (key.name === "home") return setStore("selected", 0);
      if (key.name === "end")
        return setStore(
          "selected",
          Math.max(0, (store.workspace?.pullRequests.length ?? 1) - 1),
        );
      if (["return", "o", "right"].includes(key.name)) return openPullRequest();
      return;
    }

    if (store.view === "stack") {
      if (["j", "down"].includes(key.name)) return moveStack(1);
      if (["k", "up"].includes(key.name)) return moveStack(-1);
      if (key.name === "pagedown") return moveStack(pageSize(), false);
      if (key.name === "pageup") return moveStack(-pageSize(), false);
      if (key.name === "home") return setStore("stackSelected", 0);
      if (key.name === "end")
        return setStore(
          "stackSelected",
          Math.max(0, (stack()?.branches.length ?? 1) - 1),
        );
      if (["return", "o", "right"].includes(key.name))
        return openSelectedStackPullRequest();
      if (["escape", "backspace", "b", "left"].includes(key.name)) {
        setStore("view", "inbox");
      }
      return;
    }

    if (["escape", "backspace", "b", "left"].includes(key.name)) {
      setStore("view", store.backView);
      return;
    }
    const sectionKeys: Partial<Record<string, Section>> = {
      o: "overview",
      v: "conversation",
      f: "files",
      c: "checks",
      r: "review",
    };
    const section = sectionKeys[key.name];
    if (section) return showSection(section);
    if (key.name === "m")
      return execute(commands.find((item) => item.id === "merge")!);
  });

  return (
    <box
      width="100%"
      height="100%"
      flexDirection="column"
      backgroundColor={theme.background}
    >
      <Header
        repository={store.repository}
        view={store.view}
        narrow={narrow()}
        onBack={() =>
          setStore("view", store.view === "detail" ? store.backView : "inbox")
        }
      />
      <box flexGrow={1} minHeight={0} alignItems="center">
        <box
          width={Math.min(92, Math.max(20, dimensions().width - 4))}
          flexGrow={1}
          minHeight={0}
        >
          <Switch>
            <Match when={store.status === "loading"}>
              <StartupState phase={store.phase} repository={store.repository} />
            </Match>
            <Match when={store.status === "error"}>
              <LoadError
                repository={store.repository}
                message={store.error ?? "GitHub could not be reached."}
                onRetry={() => void refresh()}
              />
            </Match>
            <Match
              when={
                (store.status === "ready" || store.status === "empty") &&
                store.view === "stack" &&
                stack()
              }
            >
              <StackTimeline
                stack={stack()!}
                pullRequests={store.workspace?.pullRequests ?? []}
                selected={store.stackSelected}
                dense={dense()}
                narrow={narrow()}
                onSelect={(index) => setStore("stackSelected", index)}
                onOpen={openPullRequestByNumber}
              />
            </Match>
            <Match when={store.status === "empty"}>
              <EmptyWorkspace
                repository={store.repository}
                refreshing={store.refreshing}
                stack={stack()}
                onRefresh={() => void refresh()}
                onOpenStack={() => void openStack()}
              />
            </Match>
            <Match when={store.status === "ready" && store.workspace}>
              <Switch>
                <Match when={store.view === "inbox"}>
                  <Inbox
                    workspace={store.workspace!}
                    selected={store.selected}
                    dense={dense()}
                    onSelect={openPullRequest}
                    onOpenStack={() => void openStack()}
                  />
                </Match>
                <Match when={store.view === "detail"}>
                  <PullRequestDetail
                    pullRequest={selected()}
                    section={store.section}
                    dense={dense()}
                    narrow={narrow()}
                    onSection={showSection}
                    onMerge={() =>
                      execute(commands.find((item) => item.id === "merge")!)
                    }
                  />
                </Match>
              </Switch>
            </Match>
          </Switch>
        </box>
      </box>
      <ToastNotice
        toast={store.overlay === "none" ? store.toast : undefined}
        onDismiss={dismissToast}
      />
      <StatusBar
        status={store.view === "stack" ? "ready" : store.status}
        view={store.view}
        dense={dense()}
        narrow={narrow()}
      />
      <Show when={store.overlay === "palette"}>
        <CommandPalette
          query={query()}
          setQuery={(value) => {
            setQuery(value);
            setStore("paletteIndex", 0);
          }}
          commands={filtered()}
          selected={store.paletteIndex}
          onSelect={(index) => {
            setStore("paletteIndex", index);
            const command = filtered()[index];
            if (command) execute(command);
          }}
          onInput={(input) => (paletteInput = input)}
          onClose={() => closeOverlay()}
        />
      </Show>
      <Show when={store.overlay === "help"}>
        <HelpDialog view={store.view} onClose={() => closeOverlay()} />
      </Show>
      <Show when={store.overlay === "confirm" && store.action}>
        <ActionDialog
          action={store.action!}
          running={store.actionRunning}
          error={store.actionError}
          onConfirm={() => void confirmAction()}
          onClose={() => closeOverlay("Cancelled — nothing changed")}
        />
      </Show>
    </box>
  );
}

function Header(props: {
  repository?: string;
  view: View;
  narrow: boolean;
  onBack: () => void;
}) {
  const dimensions = useTerminalDimensions();
  return (
    <box height={3} flexShrink={0} flexDirection="column">
      <box
        height={2}
        flexDirection="row"
        alignItems="center"
        justifyContent="space-between"
        paddingLeft={2}
        paddingRight={2}
      >
        <box flexDirection="row" gap={1}>
          <ProductBrand />
          <Show when={props.view !== "inbox"}>
            <text fg={theme.subtle}>/</text>
            <text fg={theme.muted} onMouseUp={props.onBack}>
              {props.view === "stack" ? "stack" : "pull requests"}
            </text>
          </Show>
        </box>
        <box flexDirection="row" gap={2}>
          <Show when={!props.narrow && props.repository}>
            <text fg={theme.muted}>{props.repository}</text>
          </Show>
        </box>
      </box>
      <box paddingLeft={1} paddingRight={1}>
        <text fg={theme.border}>
          {"─".repeat(Math.max(1, dimensions().width - 2))}
        </text>
      </box>
    </box>
  );
}

function BrandWordmark() {
  return (
    <text attributes={TextAttributes.BOLD}>
      <span style={{ fg: theme.primary }}>You</span>
      <span style={{ fg: theme.text }}>Negotiate</span>
      <span style={{ fg: theme.muted }}>®</span>
    </text>
  );
}

function ProductBrand() {
  return (
    <box flexDirection="row" gap={1}>
      <BrandWordmark />
      <text fg={theme.subtle}>/</text>
      <text fg={theme.primaryBright} attributes={TextAttributes.BOLD}>
        gh flow
      </text>
    </box>
  );
}

const spinnerFrames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

function Spinner() {
  const [frame, setFrame] = createSignal(0);

  onMount(() => {
    const timer = setInterval(
      () => setFrame((current) => (current + 1) % spinnerFrames.length),
      80,
    );
    onCleanup(() => clearInterval(timer));
  });

  return <text fg={theme.primary}>{spinnerFrames[frame()]}</text>;
}

function StartupState(props: { phase: LoadPhase; repository?: string }) {
  const label = () =>
    props.phase === "repository"
      ? "Finding your GitHub workspace"
      : props.phase === "pullRequests"
        ? "Loading pull requests"
        : "Checking stacked pull requests";

  return (
    <box flexGrow={1} alignItems="center" justifyContent="center" gap={1}>
      <ProductBrand />
      <box flexDirection="row" gap={1} paddingTop={1}>
        <Spinner />
        <text fg={theme.text}>{label()}</text>
      </box>
      <Show when={props.repository}>
        <text fg={theme.subtle}>{props.repository}</text>
      </Show>
    </box>
  );
}

function EmptyWorkspace(props: {
  repository?: string;
  refreshing: boolean;
  stack?: StackData;
  onRefresh: () => void;
  onOpenStack: () => void;
}) {
  return (
    <box flexGrow={1} alignItems="center" justifyContent="center" gap={1}>
      <ProductBrand />
      <text fg={theme.success} attributes={TextAttributes.BOLD}>
        ✓ You are all caught up
      </text>
      <text fg={theme.muted}>
        {props.repository
          ? `${props.repository} has no open pull requests.`
          : "This repository has no open pull requests."}
      </text>
      <box flexDirection="row" gap={1} paddingTop={1}>
        <Show
          when={props.refreshing}
          fallback={<text fg={theme.primary}>↻</text>}
        >
          <Spinner />
        </Show>
        <text fg={theme.primaryBright} onMouseUp={props.onRefresh}>
          {props.refreshing ? "Checking again…" : "[r] Check again"}
        </text>
      </box>
      <Show when={props.stack}>
        {(stack: () => StackData) => (
          <box flexDirection="row" gap={1} paddingTop={1}>
            <text fg={theme.muted}>
              {stack().branches.length} stacked branch
              {stack().branches.length === 1 ? "" : "es"} still in your checkout
            </text>
            <text fg={theme.primaryBright} onMouseUp={props.onOpenStack}>
              [s] View stack
            </text>
          </box>
        )}
      </Show>
    </box>
  );
}

function LoadError(props: {
  repository?: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <box flexGrow={1} alignItems="center" justifyContent="center" gap={1}>
      <ProductBrand />
      <text fg={theme.danger} attributes={TextAttributes.BOLD}>
        GitHub could not be loaded
      </text>
      <Show when={props.repository}>
        <text fg={theme.muted}>{props.repository}</text>
      </Show>
      <box
        width="80%"
        maxWidth={72}
        paddingLeft={2}
        paddingRight={2}
        paddingTop={1}
        paddingBottom={1}
        marginTop={1}
        backgroundColor={theme.panel}
        border={["left"]}
        borderColor={theme.danger}
      >
        <text fg={theme.muted}>{props.message}</text>
      </box>
      <box flexDirection="row" paddingTop={1}>
        <text fg={theme.primaryBright} onMouseUp={props.onRetry}>
          [r] Retry
        </text>
      </box>
    </box>
  );
}

function Inbox(props: {
  workspace: WorkspaceData;
  selected: number;
  dense: boolean;
  onSelect: (index: number) => void;
  onOpenStack: () => void;
}) {
  let list: ScrollBoxRenderable | undefined;
  const stack = () =>
    props.workspace.stack?.status === "ready"
      ? props.workspace.stack.data
      : undefined;

  createEffect(() => {
    const number = props.workspace.pullRequests[props.selected]?.number;
    if (number === undefined) return;
    queueMicrotask(() => list?.scrollChildIntoView(`inbox-pr-${number}`));
  });

  return (
    <box flexGrow={1} minHeight={0} paddingTop={props.dense ? 0 : 1}>
      <box flexShrink={0} paddingLeft={1} paddingBottom={props.dense ? 1 : 2}>
        <text fg={theme.text} attributes={TextAttributes.BOLD}>
          What needs your attention?
        </text>
        <text fg={theme.muted}>
          {`${props.workspace.pullRequests.length} open pull request${props.workspace.pullRequests.length === 1 ? "" : "s"} · start with the highlighted one`}
        </text>
      </box>
      <Show when={stack()}>
        {(data: () => StackData) => (
          <StackSummary stack={data()} onOpen={props.onOpenStack} />
        )}
      </Show>
      <scrollbox
        flexGrow={1}
        ref={(scrollbox) => (list = scrollbox)}
        scrollbarOptions={{ visible: false }}
      >
        <For each={props.workspace.pullRequests}>
          {(pullRequest, index) => {
            const active = () => index() === props.selected;
            const state = () => pullRequestState(pullRequest);
            return (
              <box
                id={`inbox-pr-${pullRequest.number}`}
                paddingLeft={1}
                paddingRight={1}
                paddingTop={props.dense ? 0 : 1}
                paddingBottom={props.dense ? 0 : 1}
                marginBottom={props.dense ? 0 : 1}
                backgroundColor={active() ? theme.selected : transparent}
                onMouseUp={() => props.onSelect(index())}
              >
                <box flexDirection="row" gap={1}>
                  <text fg={active() ? theme.primary : theme.subtle}>
                    {active() ? "┃" : " "}
                  </text>
                  <text
                    fg={active() ? theme.text : theme.muted}
                    attributes={active() ? TextAttributes.BOLD : undefined}
                  >
                    #{pullRequest.number} {pullRequest.title}
                  </text>
                </box>
                <box
                  paddingLeft={2}
                  flexDirection="row"
                  justifyContent="space-between"
                >
                  <text fg={state().tone}>{state().label}</text>
                  <text fg={theme.subtle}>
                    {pullRequest.author} · {relativeTime(pullRequest.updatedAt)}
                  </text>
                </box>
              </box>
            );
          }}
        </For>
      </scrollbox>
    </box>
  );
}

function StackSummary(props: { stack: StackData; onOpen: () => void }) {
  const needsRebase = () =>
    props.stack.branches.filter((branch) => branch.needsRebase).length;
  return (
    <box
      flexShrink={0}
      flexDirection="row"
      justifyContent="space-between"
      marginBottom={1}
      paddingLeft={1}
      paddingRight={1}
      onMouseUp={props.onOpen}
    >
      <text fg={theme.muted}>
        <span style={{ fg: theme.primaryBright }}>Stack</span> ·{" "}
        {props.stack.branches.length} layer
        {props.stack.branches.length === 1 ? "" : "s"}
        <Show when={needsRebase() > 0}>
          <span style={{ fg: theme.danger }}>
            {" "}
            · {needsRebase()} needs rebase
          </span>
        </Show>
      </text>
      <text fg={theme.primaryBright}>[s] open</text>
    </box>
  );
}

function StackTimeline(props: {
  stack: StackData;
  pullRequests: PullRequest[];
  selected: number;
  dense: boolean;
  narrow: boolean;
  onSelect: (index: number) => void;
  onOpen: (number: number) => void;
}) {
  let timeline: ScrollBoxRenderable | undefined;
  const branches = createMemo(() => [...props.stack.branches].reverse());
  const pullRequest = (branch: StackBranch) =>
    branch.pullRequest
      ? props.pullRequests.find(
          (item) => item.number === branch.pullRequest?.number,
        )
      : undefined;
  const open = () =>
    props.stack.branches.filter(
      (branch) => branch.pullRequest?.state === "OPEN",
    ).length;
  const merged = () =>
    props.stack.branches.filter((branch) => branch.isMerged).length;

  createEffect(() => {
    const selected = props.selected;
    queueMicrotask(() =>
      timeline?.scrollChildIntoView(`stack-branch-${selected}`),
    );
  });

  return (
    <box
      flexGrow={1}
      minHeight={0}
      paddingLeft={1}
      paddingRight={1}
      paddingTop={props.dense ? 0 : 1}
    >
      <box flexShrink={0} paddingBottom={props.dense ? 1 : 2}>
        <text fg={theme.text} attributes={TextAttributes.BOLD}>
          Stacked pull requests
        </text>
        <text fg={theme.muted}>
          Each pull request builds on the one below it.
        </text>
        <text fg={theme.subtle}>
          {props.stack.branches.length} layer
          {props.stack.branches.length === 1 ? "" : "s"} · {open()} open ·{" "}
          {merged()} merged
        </text>
      </box>

      <scrollbox
        flexGrow={1}
        ref={(scrollbox) => (timeline = scrollbox)}
        scrollbarOptions={{ visible: false }}
      >
        <For each={branches()}>
          {(branch, index) => {
            const active = () => index() === props.selected;
            const state = () => stackBranchState(branch);
            const details = () => pullRequest(branch);
            const parent = () =>
              branches()[index() + 1]?.name ?? props.stack.trunk;
            return (
              <>
                <box
                  id={`stack-branch-${index()}`}
                  flexDirection="row"
                  paddingLeft={1}
                  paddingRight={1}
                  paddingTop={props.dense ? 0 : 1}
                  paddingBottom={props.dense ? 0 : 1}
                  backgroundColor={active() ? theme.selected : transparent}
                  onMouseUp={() => {
                    props.onSelect(index());
                    if (branch.pullRequest)
                      props.onOpen(branch.pullRequest.number);
                  }}
                >
                  <box width={3} flexShrink={0} alignItems="center">
                    <text fg={branch.isCurrent ? theme.primary : theme.subtle}>
                      {branch.isCurrent ? "◆" : "○"}
                    </text>
                  </box>
                  <box flexGrow={1} minWidth={0}>
                    <box flexDirection="row" justifyContent="space-between">
                      <text
                        fg={active() ? theme.text : theme.muted}
                        attributes={active() ? TextAttributes.BOLD : undefined}
                      >
                        {branch.pullRequest
                          ? `#${branch.pullRequest.number} `
                          : ""}
                        {branch.name}
                      </text>
                      <text fg={state().tone}>
                        {branch.isCurrent ? "current · " : ""}
                        {state().label}
                      </text>
                    </box>
                    <Show when={!props.narrow}>
                      <text fg={theme.subtle}>
                        {details()?.title ?? `builds on ${parent()}`}
                      </text>
                    </Show>
                  </box>
                </box>
                <box height={1} paddingLeft={2}>
                  <text fg={theme.border}>│</text>
                </box>
              </>
            );
          }}
        </For>
        <box flexDirection="row" paddingLeft={1} paddingRight={1}>
          <box width={3} flexShrink={0} alignItems="center">
            <text fg={theme.success}>◆</text>
          </box>
          <box flexGrow={1} flexDirection="row" justifyContent="space-between">
            <text fg={theme.muted}>{props.stack.trunk}</text>
            <text fg={theme.success}>trunk</text>
          </box>
        </box>
        <Show when={branches().length === 0}>
          <box paddingTop={2} alignItems="center">
            <text fg={theme.muted}>This stack has no branches yet.</text>
          </box>
        </Show>
      </scrollbox>
    </box>
  );
}

function stackBranchState(branch: StackBranch): {
  label: string;
  tone: string;
} {
  if (branch.needsRebase) return { label: "needs rebase", tone: theme.danger };
  if (branch.isQueued || branch.pullRequest?.state === "QUEUED")
    return { label: "queued", tone: theme.warning };
  if (branch.isMerged || branch.pullRequest?.state === "MERGED")
    return { label: "merged", tone: theme.success };
  if (branch.pullRequest)
    return { label: "open PR", tone: theme.primaryBright };
  return { label: "local only", tone: theme.muted };
}

function PullRequestDetail(props: {
  pullRequest?: PullRequest;
  section: Section;
  dense: boolean;
  narrow: boolean;
  onSection: (section: Section) => void;
  onMerge: () => void;
}) {
  return (
    <Show
      when={props.pullRequest}
      fallback={
        <box flexGrow={1} alignItems="center" justifyContent="center">
          <text fg={theme.muted}>No pull request selected</text>
        </box>
      }
    >
      {(pullRequest: () => PullRequest) => {
        const state = () => pullRequestState(pullRequest());
        const next = () => nextStep(pullRequest());
        return (
          <box
            flexGrow={1}
            minHeight={0}
            paddingLeft={1}
            paddingRight={1}
            paddingTop={props.dense ? 0 : 1}
          >
            <box flexShrink={0} gap={props.dense ? 0 : 1}>
              <text fg={theme.muted}>PULL REQUEST #{pullRequest().number}</text>
              <text fg={theme.text} attributes={TextAttributes.BOLD}>
                {pullRequest().title}
              </text>
              <Show when={!props.narrow}>
                <text fg={theme.muted}>
                  {pullRequest().author} · {pullRequest().headRef} →{" "}
                  {pullRequest().baseRef}
                </text>
              </Show>
            </box>

            <box
              flexShrink={0}
              marginTop={1}
              marginBottom={1}
              paddingLeft={1}
              paddingRight={1}
              paddingTop={props.dense ? 0 : 1}
              paddingBottom={props.dense ? 0 : 1}
              backgroundColor={theme.panel}
              border={["left"]}
              borderColor={state().tone}
            >
              <text fg={state().tone} attributes={TextAttributes.BOLD}>
                {state().headline}
              </text>
              <text fg={theme.muted}>{state().explanation}</text>
              <box paddingTop={props.dense ? 0 : 1} flexDirection="row" gap={1}>
                <text fg={next().tone}>[{next().key}]</text>
                <text fg={theme.text}>{next().label}</text>
              </box>
            </box>

            <box flexShrink={0} flexDirection="row" gap={2} paddingBottom={1}>
              <For
                each={
                  [
                    "overview",
                    "checks",
                    "files",
                    "conversation",
                    "review",
                  ] as Section[]
                }
              >
                {(section) => (
                  <Show
                    when={
                      !props.narrow ||
                      ["overview", "checks", "files"].includes(section)
                    }
                  >
                    <text
                      fg={
                        props.section === section
                          ? theme.primaryBright
                          : theme.muted
                      }
                      attributes={
                        props.section === section
                          ? TextAttributes.BOLD
                          : undefined
                      }
                      onMouseUp={() => props.onSection(section)}
                    >
                      {section === "conversation"
                        ? "v Conversation"
                        : `${section[0]} ${sectionLabels[section]}`}
                    </text>
                  </Show>
                )}
              </For>
            </box>

            <scrollbox
              flexGrow={1}
              paddingTop={1}
              scrollbarOptions={{ visible: false }}
            >
              <DetailSection
                pullRequest={pullRequest()}
                section={props.section}
                onMerge={props.onMerge}
              />
            </scrollbox>
          </box>
        );
      }}
    </Show>
  );
}

function DetailSection(props: {
  pullRequest: PullRequest;
  section: Section;
  onMerge: () => void;
}) {
  const passed = () =>
    props.pullRequest.checks.filter((check) => check.status === "passed")
      .length;
  return (
    <Switch>
      <Match when={props.section === "overview"}>
        <box gap={1} paddingBottom={2}>
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            What changed
          </text>
          <text fg={theme.muted}>
            {props.pullRequest.description || "No description was provided."}
          </text>
          <box flexDirection="row" gap={3} paddingTop={1}>
            <Metric
              label="checks"
              value={`${passed()}/${props.pullRequest.checks.length}`}
              tone={
                passed() === props.pullRequest.checks.length
                  ? theme.success
                  : theme.warning
              }
            />
            <Metric
              label="files"
              value={String(props.pullRequest.changedFiles)}
              tone={theme.text}
            />
            <Metric
              label="added"
              value={`+${props.pullRequest.additions}`}
              tone={theme.success}
            />
            <Metric
              label="removed"
              value={`-${props.pullRequest.deletions}`}
              tone={theme.danger}
            />
          </box>
        </box>
      </Match>
      <Match when={props.section === "checks"}>
        <box gap={1} paddingBottom={2}>
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            Checks · {passed()}/{props.pullRequest.checks.length} passed
          </text>
          <For each={props.pullRequest.checks}>
            {(check) => <CheckRow check={check} />}
          </For>
          <Show when={props.pullRequest.checks.length === 0}>
            <text fg={theme.muted}>No checks were reported.</text>
          </Show>
        </box>
      </Match>
      <Match when={props.section === "files"}>
        <box gap={1} paddingBottom={2}>
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            Changed files
          </text>
          <text fg={theme.muted}>
            {props.pullRequest.changedFiles} files changed ·{" "}
            <span style={{ fg: theme.success }}>
              +{props.pullRequest.additions}
            </span>{" "}
            <span style={{ fg: theme.danger }}>
              -{props.pullRequest.deletions}
            </span>
          </text>
          <text fg={theme.muted}>
            File-level details are not loaded in this version.
          </text>
          <text fg={theme.subtle}>
            gh pr view {props.pullRequest.number} --repo{" "}
            {props.pullRequest.repository} --web
          </text>
        </box>
      </Match>
      <Match when={props.section === "conversation"}>
        <box gap={1} paddingBottom={2}>
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            Conversation
          </text>
          <text fg={theme.muted}>
            Comments and review threads are not loaded in this version.
          </text>
          <text fg={theme.subtle}>
            gh pr view {props.pullRequest.number} --repo{" "}
            {props.pullRequest.repository} --comments
          </text>
        </box>
      </Match>
      <Match when={props.section === "review"}>
        <box gap={1} paddingBottom={2}>
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            Review
          </text>
          <text fg={theme.muted}>
            Read the changes and checks before making a decision.
          </text>
          <text fg={theme.primary} onMouseUp={props.onMerge}>
            [m] Review and merge on GitHub
          </text>
          <text fg={theme.warning}>
            Write actions always show their target and require confirmation.
          </text>
        </box>
      </Match>
    </Switch>
  );
}

function ToastNotice(props: { toast?: ToastState; onDismiss: () => void }) {
  const dimensions = useTerminalDimensions();
  const tone = (toast: ToastState) =>
    ({
      info: theme.primaryBright,
      success: theme.success,
      warning: theme.warning,
      error: theme.danger,
    })[toast.tone];
  const marker = (toast: ToastState) =>
    ({ info: "i", success: "✓", warning: "!", error: "×" })[toast.tone];

  return (
    <Show when={props.toast}>
      {(toast: () => ToastState) => (
        <box
          position="absolute"
          right={dimensions().width < 64 ? 1 : 2}
          bottom={3}
          width={Math.min(64, Math.max(18, dimensions().width - 4))}
          minHeight={3}
          zIndex={2000}
          flexDirection="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          paddingLeft={2}
          paddingRight={1}
          paddingTop={1}
          paddingBottom={1}
          backgroundColor={theme.panel}
          border={["left"]}
          borderColor={tone(toast())}
        >
          <box flexGrow={1} minWidth={0} flexDirection="row" gap={1}>
            <Show
              when={toast().busy}
              fallback={<text fg={tone(toast())}>{marker(toast())}</text>}
            >
              <Spinner />
            </Show>
            <text fg={theme.text}>{toast().message}</text>
          </box>
          <Show when={!toast().busy}>
            <text fg={theme.subtle} onMouseUp={props.onDismiss}>
              ×
            </text>
          </Show>
        </box>
      )}
    </Show>
  );
}

function StatusBar(props: {
  status: WorkspaceStatus;
  view: View;
  dense: boolean;
  narrow: boolean;
}) {
  const dimensions = useTerminalDimensions();
  return (
    <box
      height={2}
      flexShrink={0}
      flexDirection="column"
      backgroundColor={theme.background}
    >
      <box paddingLeft={1} paddingRight={1}>
        <text fg={theme.border}>
          {"─".repeat(Math.max(1, dimensions().width - 2))}
        </text>
      </box>
      <box
        flexDirection="row"
        justifyContent="space-between"
        paddingLeft={2}
        paddingRight={2}
      >
        <Show when={!props.narrow}>
          <text fg={theme.subtle}>
            {props.view === "inbox"
              ? "PULL REQUESTS"
              : props.view === "stack"
                ? "STACK"
                : "PULL REQUEST DETAIL"}
          </text>
        </Show>
        <box flexDirection="row" gap={2}>
          <Switch>
            <Match when={props.status === "loading"}>
              <text fg={theme.muted}>Please wait</text>
            </Match>
            <Match when={props.status === "error"}>
              <text fg={theme.muted}>
                <span style={{ fg: theme.primaryBright }}>r</span> retry
              </text>
            </Match>
            <Match when={props.status === "empty"}>
              <text fg={theme.muted}>
                <span style={{ fg: theme.primaryBright }}>r</span> refresh
              </text>
              <text fg={theme.muted}>
                <span style={{ fg: theme.primaryBright }}>?</span> help
              </text>
            </Match>
            <Match when={props.status === "ready"}>
              <Show when={props.view === "inbox"}>
                <text fg={theme.muted}>
                  <span style={{ fg: theme.primaryBright }}>↑↓</span> move
                </text>
                <text fg={theme.muted}>
                  <span style={{ fg: theme.primaryBright }}>enter</span> open
                </text>
              </Show>
              <Show when={props.view === "detail"}>
                <text fg={theme.muted}>
                  <span style={{ fg: theme.primaryBright }}>esc</span> back
                </text>
              </Show>
              <Show when={props.view === "stack"}>
                <text fg={theme.muted}>
                  <span style={{ fg: theme.primaryBright }}>↑↓</span> layer
                </text>
                <text fg={theme.muted}>
                  <span style={{ fg: theme.primaryBright }}>enter</span> open
                </text>
                <text fg={theme.muted}>
                  <span style={{ fg: theme.primaryBright }}>esc</span> back
                </text>
              </Show>
              <text fg={theme.muted}>
                <span style={{ fg: theme.primaryBright }}>/</span> actions
              </text>
              <text fg={theme.muted}>
                <span style={{ fg: theme.primaryBright }}>?</span> help
              </text>
            </Match>
          </Switch>
          <text fg={theme.muted}>
            <span style={{ fg: theme.primaryBright }}>q</span> quit
          </text>
        </box>
      </box>
    </box>
  );
}

function Modal(props: { children: unknown }) {
  const dimensions = useTerminalDimensions();
  return (
    <box
      position="absolute"
      left={0}
      top={0}
      width={dimensions().width}
      height={dimensions().height}
      alignItems="center"
      paddingTop={Math.max(2, Math.floor(dimensions().height / 6))}
      backgroundColor={RGBA.fromInts(0, 0, 0, 185)}
      zIndex={3000}
    >
      <box
        width={Math.min(72, dimensions().width - 4)}
        maxHeight={dimensions().height - 4}
        backgroundColor={theme.panel}
        border
        borderStyle="rounded"
        borderColor={theme.border}
        paddingTop={1}
        paddingBottom={1}
      >
        {props.children as never}
      </box>
    </box>
  );
}

function CommandPalette(props: {
  query: string;
  setQuery: (value: string) => void;
  commands: Command[];
  selected: number;
  onSelect: (index: number) => void;
  onInput: (input: InputRenderable) => void;
  onClose: () => void;
}) {
  const dimensions = useTerminalDimensions();
  const dense = () => dimensions().height < 30;
  return (
    <Modal>
      <box paddingLeft={3} paddingRight={3} gap={1}>
        <box flexDirection="row" justifyContent="space-between">
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            What do you want to do?
          </text>
          <text fg={theme.muted} onMouseUp={props.onClose}>
            esc
          </text>
        </box>
        <box flexDirection="row" paddingTop={1} paddingBottom={1}>
          <text fg={theme.primary}>› </text>
          <input
            value={props.query}
            placeholder="Type an action"
            placeholderColor={theme.muted}
            textColor={theme.text}
            focusedTextColor={theme.text}
            focusedBackgroundColor={theme.panel}
            cursorColor={theme.primary}
            onInput={props.setQuery}
            ref={props.onInput}
          />
        </box>
      </box>
      <box paddingTop={1}>
        <For each={props.commands}>
          {(command, index) => {
            const active = () => index() === props.selected;
            const intentTone = () =>
              active()
                ? theme.background
                : command.intent === "write"
                  ? theme.warning
                  : command.intent === "read"
                    ? theme.primaryBright
                    : theme.subtle;
            return (
              <box
                paddingLeft={3}
                paddingRight={3}
                paddingTop={dense() ? 0 : 1}
                paddingBottom={dense() ? 0 : 1}
                backgroundColor={active() ? theme.primary : transparent}
                onMouseUp={() => props.onSelect(index())}
              >
                <box flexDirection="row" justifyContent="space-between">
                  <text
                    fg={active() ? theme.background : theme.text}
                    attributes={active() ? TextAttributes.BOLD : undefined}
                  >
                    {command.title}
                  </text>
                  <box flexDirection="row" gap={2}>
                    <text fg={intentTone()}>
                      {command.intent.toUpperCase()}
                    </text>
                    <text fg={active() ? theme.background : theme.muted}>
                      {command.shortcut ?? ""}
                    </text>
                  </box>
                </box>
                <Show when={!dense()}>
                  <text fg={active() ? theme.element : theme.muted}>
                    {command.description}
                  </text>
                </Show>
              </box>
            );
          }}
        </For>
        <Show when={props.commands.length === 0}>
          <box paddingLeft={3} paddingTop={1}>
            <text fg={theme.muted}>No matching actions</text>
          </box>
        </Show>
      </box>
      <box
        paddingLeft={3}
        paddingRight={3}
        paddingTop={1}
        flexDirection="row"
        justifyContent="space-between"
      >
        <text fg={theme.muted}>↑↓ move · enter choose</text>
        <Show when={!dense()}>
          <text fg={theme.subtle}>
            <span style={{ fg: theme.primaryBright }}>READ</span> inspect ·{" "}
            <span style={{ fg: theme.warning }}>WRITE</span> changes GitHub
          </text>
        </Show>
      </box>
    </Modal>
  );
}

function HelpDialog(props: { view: View; onClose: () => void }) {
  return (
    <Modal>
      <box paddingLeft={3} paddingRight={3} gap={1}>
        <box
          flexDirection="row"
          justifyContent="space-between"
          paddingBottom={1}
        >
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            Keyboard help
          </text>
          <text fg={theme.muted} onMouseUp={props.onClose}>
            esc
          </text>
        </box>
        <Show when={props.view === "inbox"}>
          <HelpRow keys="↑ ↓  or  j k" label="Move through pull requests" />
          <HelpRow keys="pgup pgdn" label="Move one visible page" />
          <HelpRow keys="home end" label="Jump to the first or last item" />
          <HelpRow keys="enter" label="Open the highlighted pull request" />
        </Show>
        <Show when={props.view === "detail"}>
          <HelpRow keys="esc  or  b" label="Go back to pull requests" />
          <HelpRow keys="o c f v r" label="Open a detail section" />
          <HelpRow keys="m" label="Review and confirm a GitHub merge" />
        </Show>
        <Show when={props.view === "stack"}>
          <HelpRow keys="↑ ↓  or  j k" label="Move through stack layers" />
          <HelpRow keys="pgup pgdn" label="Move one visible page" />
          <HelpRow keys="home end" label="Jump to the first or last layer" />
          <HelpRow keys="enter" label="Open the pull request when available" />
          <HelpRow keys="esc  or  b" label="Go back to pull requests" />
        </Show>
        <HelpRow keys="s" label="Open the current stacked pull requests" />
        <HelpRow keys="/  or  ctrl+p" label="Search every action" />
        <HelpRow keys="ctrl+r" label="Refresh from GitHub" />
        <HelpRow keys="q" label="Quit" />
      </box>
    </Modal>
  );
}

function ActionDialog(props: {
  action: ActionPlan;
  running: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const dimensions = useTerminalDimensions();
  const dense = () => dimensions().height < 28;

  return (
    <Modal>
      <box paddingLeft={3} paddingRight={3} gap={1} flexDirection="column">
        <box
          flexDirection="row"
          justifyContent="space-between"
          paddingBottom={dense() ? 0 : 1}
        >
          <text fg={theme.text} attributes={TextAttributes.BOLD}>
            {props.action.title}
          </text>
          <Show when={!props.running}>
            <text fg={theme.muted} onMouseUp={props.onClose}>
              esc
            </text>
          </Show>
        </box>
        <box
          flexDirection="row"
          gap={1}
          paddingLeft={1}
          paddingRight={1}
          backgroundColor={theme.element}
          border={["left"]}
          borderColor={theme.warning}
        >
          <text fg={theme.warning} attributes={TextAttributes.BOLD}>
            WRITE
          </text>
          <text fg={theme.muted}>changes GitHub · irreversible</text>
        </box>
        <text fg={theme.muted}>{props.action.explanation}</text>
        <text fg={theme.text}>Target · {props.action.target}</text>
        <Show
          when={!dense()}
          fallback={
            <text fg={theme.muted}>
              Effects · {props.action.effects.join(" · ")}
            </text>
          }
        >
          <box flexDirection="column">
            <text fg={theme.muted}>GitHub will:</text>
            <For each={props.action.effects}>
              {(effect) => (
                <box flexDirection="row" gap={1}>
                  <text fg={theme.warning}>•</text>
                  <text fg={theme.text}>{effect}</text>
                </box>
              )}
            </For>
          </box>
        </Show>
        <box flexDirection="column">
          <text fg={theme.muted}>Exact command</text>
          <box backgroundColor={theme.element} paddingLeft={1} paddingRight={1}>
            <text fg={theme.cyan}>
              {props.action.equivalentCommand.join(" ")}
            </text>
          </box>
        </box>
        <Show when={props.error}>
          {(error: () => string) => (
            <box
              flexDirection="column"
              marginTop={1}
              paddingLeft={1}
              paddingRight={1}
              border={["left"]}
              borderColor={theme.danger}
              backgroundColor={theme.element}
            >
              <text fg={theme.danger} attributes={TextAttributes.BOLD}>
                Write failed
              </text>
              <text fg={theme.muted}>
                {dense() ? error().split("\n")[0] : error()}
              </text>
            </box>
          )}
        </Show>
        <Show
          when={props.running}
          fallback={
            <box
              flexDirection="row"
              justifyContent="flex-end"
              gap={2}
              paddingTop={1}
            >
              <text fg={theme.muted} onMouseUp={props.onClose}>
                <b>n</b> cancel
              </text>
              <text fg={theme.primary} onMouseUp={props.onConfirm}>
                <b>y</b> merge now
              </text>
            </box>
          }
        >
          <box
            flexDirection="row"
            justifyContent="flex-end"
            gap={1}
            paddingTop={1}
          >
            <Spinner />
            <text fg={theme.text}>Writing to GitHub…</text>
          </box>
        </Show>
      </box>
    </Modal>
  );
}

function Metric(props: { label: string; value: string; tone: string }) {
  return (
    <box>
      <text fg={props.tone} attributes={TextAttributes.BOLD}>
        {props.value}
      </text>
      <text fg={theme.muted}>{props.label}</text>
    </box>
  );
}

function CheckRow(props: { check: Check }) {
  const marker = () =>
    ({ passed: "✓", running: "◒", failed: "×", queued: "○", skipped: "−" })[
      props.check.status
    ];
  const tone = () =>
    ({
      passed: theme.success,
      running: theme.warning,
      failed: theme.danger,
      queued: theme.muted,
      skipped: theme.subtle,
    })[props.check.status];
  return (
    <box
      flexDirection="row"
      justifyContent="space-between"
      backgroundColor={theme.panel}
      paddingLeft={1}
      paddingRight={1}
    >
      <text fg={theme.text}>
        <span style={{ fg: tone() }}>{marker()}</span> {props.check.name}
      </text>
      <text fg={theme.muted}>{props.check.detail}</text>
    </box>
  );
}

function HelpRow(props: { keys: string; label: string }) {
  return (
    <box flexDirection="row">
      <text fg={theme.primary} width={18}>
        {props.keys}
      </text>
      <text fg={theme.muted}>{props.label}</text>
    </box>
  );
}

function pullRequestState(pullRequest: PullRequest): {
  label: string;
  headline: string;
  explanation: string;
  tone: string;
} {
  const failed = pullRequest.checks.filter(
    (check) => check.status === "failed",
  ).length;
  const pending = pullRequest.checks.filter((check) =>
    ["running", "queued"].includes(check.status),
  ).length;
  if (pullRequest.draft)
    return {
      label: "Draft",
      headline: "Still being worked on",
      explanation:
        "This pull request is a draft and is not ready for a decision.",
      tone: theme.muted,
    };
  if (!pullRequest.mergeable)
    return {
      label: "Blocked by merge conflicts",
      headline: "Resolve conflicts first",
      explanation: "GitHub cannot merge this branch cleanly yet.",
      tone: theme.danger,
    };
  if (failed)
    return {
      label: `${failed} check${failed === 1 ? "" : "s"} failed`,
      headline: "Fix a failing check first",
      explanation: `${failed} automated check${failed === 1 ? " is" : "s are"} blocking this pull request.`,
      tone: theme.danger,
    };
  if (pending)
    return {
      label: `${pending} check${pending === 1 ? "" : "s"} still running`,
      headline: "Wait before merging",
      explanation: `${pending} automated check${pending === 1 ? " is" : "s are"} still running. You can review the changes now.`,
      tone: theme.warning,
    };
  if (pullRequest.reviewDecision.toLowerCase().includes("approved"))
    return {
      label: "Ready to merge",
      headline: "Ready to merge",
      explanation:
        "The pull request is approved and every automated check has passed.",
      tone: theme.success,
    };
  return {
    label: "Needs a review",
    headline: "Review needed",
    explanation:
      "Every automated check passed. A person still needs to review the changes.",
    tone: theme.primary,
  };
}

function nextStep(pullRequest: PullRequest): {
  key: string;
  label: string;
  tone: string;
} {
  const failed = pullRequest.checks.some((check) => check.status === "failed");
  const pending = pullRequest.checks.some((check) =>
    ["running", "queued"].includes(check.status),
  );
  if (pullRequest.draft)
    return { key: "o", label: "Read what is changing", tone: theme.primary };
  if (!pullRequest.mergeable)
    return { key: "f", label: "Inspect the changed files", tone: theme.danger };
  if (failed)
    return { key: "c", label: "See why a check failed", tone: theme.danger };
  if (pending)
    return { key: "c", label: "Watch the running check", tone: theme.warning };
  if (pullRequest.reviewDecision.toLowerCase().includes("approved"))
    return { key: "m", label: "Review and merge", tone: theme.success };
  return { key: "r", label: "Prepare a review", tone: theme.primary };
}

function relativeTime(value: string): string {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(value)) / 60_000),
  );
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}
