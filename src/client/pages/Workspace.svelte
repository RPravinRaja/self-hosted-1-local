<!--
  Workspace route (`/workspace`): local-first scratchpad persisted under
  `WORKSPACE_STORAGE_KEY` (included in JSON export/import and data reset in Settings).
  Debounces writes during rapid typing and syncs edits across open tabs via `storage`.
-->
<script lang="ts">
  import ConfirmDialog from '$shared/components/ConfirmDialog.svelte';
  import { MAX_NOTES_LENGTH, WORKSPACE_STORAGE_KEY } from '$shared/storage/backup';
  import { copyToClipboard } from '$shared/ui/clipboard';
  import { showToast } from '$shared/ui/toast';

  const uid = $props.id();
  const SAVE_DEBOUNCE_MS = 250;

  function readStoredNotes(): string {
    if (typeof localStorage === 'undefined') return '';
    try {
      return (localStorage.getItem(WORKSPACE_STORAGE_KEY) ?? '').slice(0, MAX_NOTES_LENGTH);
    } catch {
      return '';
    }
  }

  let notes = $state(readStoredNotes());
  let saveState = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
  let clearConfirmOpen = $state(false);
  let saveTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  let pendingValue: string | null = null;

  function writeNotesNow(value: string): void {
    if (typeof localStorage === 'undefined') return;
    try {
      if (value.length > 0) {
        localStorage.setItem(WORKSPACE_STORAGE_KEY, value);
      } else {
        localStorage.removeItem(WORKSPACE_STORAGE_KEY);
      }
      saveState = 'saved';
    } catch {
      saveState = 'error';
      showToast('Storage limit reached — unable to save notes locally.', {
        id: 'workspace-save-error',
        tone: 'error',
      });
    }
  }

  function clearPendingTimer(): void {
    if (saveTimer !== null) {
      globalThis.clearTimeout(saveTimer);
      saveTimer = null;
    }
  }

  function flushPendingNotes(): void {
    clearPendingTimer();
    if (pendingValue !== null) {
      const value = pendingValue;
      pendingValue = null;
      writeNotesNow(value);
    }
  }

  function schedulePersist(value: string): void {
    pendingValue = value;
    saveState = 'saving';
    clearPendingTimer();
    saveTimer = globalThis.setTimeout(() => {
      saveTimer = null;
      if (pendingValue === null) return;
      const next = pendingValue;
      pendingValue = null;
      writeNotesNow(next);
    }, SAVE_DEBOUNCE_MS);
  }

  $effect(() => {
    if (typeof window === 'undefined') return;

    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        flushPendingNotes();
      }
    };

    window.addEventListener('pagehide', flushPendingNotes);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      flushPendingNotes();
      window.removeEventListener('pagehide', flushPendingNotes);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  });

  function handleInput(event: Event & { currentTarget: HTMLTextAreaElement }): void {
    const next = event.currentTarget.value.slice(0, MAX_NOTES_LENGTH);
    notes = next;
    schedulePersist(next);
  }

  async function handleCopy(): Promise<void> {
    if (!notes) return;
    await copyToClipboard(notes, { successMessage: 'Notes copied to clipboard' });
  }

  function executeClear(): void {
    clearConfirmOpen = false;
    clearPendingTimer();
    pendingValue = null;
    notes = '';
    writeNotesNow('');
    showToast('Workspace notes cleared', { tone: 'success' });
  }

  function handleStorage(event: StorageEvent): void {
    if (event.key !== null && event.key !== WORKSPACE_STORAGE_KEY) return;
    clearPendingTimer();
    pendingValue = null;
    notes = readStoredNotes();
    saveState = 'idle';
  }
</script>

<svelte:window onstorage={handleStorage} />

<section class="w-full max-w-2xl space-y-4 text-left">
  <header class="flex flex-wrap items-end justify-between gap-3">
    <div class="space-y-1">
      <h1 class="text-2xl font-bold tracking-tight text-ink">Workspace</h1>
      <p class="text-sm text-ink-muted">
        Local-only notes saved directly in this browser.
      </p>
    </div>

    {#if notes.length > 0}
      <div data-print-hide class="flex items-center gap-2">
        <button
          type="button"
          onclick={() => {
            void handleCopy();
          }}
          class="inline-flex items-center rounded-md border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-2"
        >
          Copy
        </button>

        <button
          type="button"
          onclick={() => {
            clearConfirmOpen = true;
          }}
          class="rounded-md border border-danger/30 bg-danger-soft px-3 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger/20"
        >
          Clear Notes
        </button>
      </div>
    {/if}
  </header>

  <div class="space-y-2 rounded-xl border border-border bg-surface p-4">
    <label for="{uid}-notes" class="sr-only">Workspace notes</label>
    <textarea
      id="{uid}-notes"
      value={notes}
      oninput={handleInput}
      maxlength={MAX_NOTES_LENGTH}
      rows={12}
      placeholder="Write local notes here. Changes save automatically to this device..."
      class="w-full resize-y rounded-lg border border-border bg-canvas p-3 text-sm text-ink placeholder:text-ink-muted"
    ></textarea>

    <div
      data-print-hide
      class="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted"
    >
      <span role="status" aria-live="polite">
        {#if saveState === 'error'}
          <span class="font-medium text-danger">Unable to save to browser storage.</span>
        {:else if saveState === 'saving'}
          Saving locally...
        {:else if saveState === 'saved'}
          <span class="text-success">Saved locally</span>
        {:else}
          Stored on this device only
        {/if}
      </span>

      <span class="font-mono">
        {notes.length.toLocaleString()} / {MAX_NOTES_LENGTH.toLocaleString()}
      </span>
    </div>
  </div>

  <ConfirmDialog
    open={clearConfirmOpen}
    title="Clear workspace notes?"
    message="This permanently removes your locally saved notes on this device."
    confirmLabel="Clear Notes"
    destructive={true}
    onCancel={() => {
      clearConfirmOpen = false;
    }}
    onConfirm={executeClear}
  />
</section>
