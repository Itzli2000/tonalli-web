import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { cn } from 'cn';
import { uploadRenphoCsv } from '@/api/renpho';
import { getSources, type Source } from '@/api/sources';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { SOURCE_NAMES, sourceLines, STATE_WORDS } from '@/source-names';
import { uploadError, uploadSummary } from '@/upload-summary';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; sources: Source[] };
type Upload = { kind: 'idle' } | { kind: 'uploading' } | { kind: 'done'; text: string } | { kind: 'failed'; text: string };

const STATE_CLASS: Record<Source['state'], string> = {
  ok: 'bg-secondary text-secondary-foreground',
  behind: 'bg-warning-surface text-warning-foreground',
  error: 'bg-destructive text-destructive-foreground',
  never: 'border-border text-muted-foreground',
};

/** Where the data comes from and when it last arrived. The scale's row uploads its CSV. */
export function SourcesSettings() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  // Each round loads the sources again; the ones on screen stay until the answer arrives.
  const [round, setRound] = useState(0);

  useEffect(() => {
    let active = true;
    getSources()
      .then((sources) => active && setState({ kind: 'ready', sources }))
      // A reload that fails keeps the rows, with the answer of the upload under them.
      .catch(() => active && setState((current) => (current.kind === 'ready' ? current : { kind: 'unavailable' })));
    return () => {
      active = false;
    };
  }, [round]);

  const reload = () => setRound((current) => current + 1);

  function retry() {
    setState({ kind: 'loading' });
    reload();
  }

  const now = new Date();
  return (
    <Card aria-labelledby="sources-title" role="region">
      <CardHeader>
        <CardTitle>
          <h2 id="sources-title">Fuentes</h2>
        </CardTitle>
        <CardDescription>De dónde llegan tus datos y cuándo llegó el último.</CardDescription>
      </CardHeader>
      <CardContent>
        {state.kind === 'loading' && (
          <div role="status" aria-label="Cargando fuentes" className="flex flex-col gap-3">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        )}
        {state.kind === 'unavailable' && (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-sm text-muted-foreground">
              No se pudieron cargar tus fuentes
            </p>
            <Button variant="outline" onClick={retry}>
              Reintentar
            </Button>
          </div>
        )}
        {state.kind === 'ready' && (
          <ul>
            {state.sources.map((source) => (
              <li key={source.source} className="flex flex-col gap-3 border-t border-border py-3.5 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-[15px] font-medium">{SOURCE_NAMES[source.source]}</p>
                    {sourceLines(source, now).map((line) => (
                      <p key={line} className="text-[13px] leading-normal text-muted-foreground">
                        {line}
                      </p>
                    ))}
                  </div>
                  <Badge variant="outline" className={cn('h-7 px-2.5 text-[13px]', STATE_CLASS[source.state])}>
                    {STATE_WORDS[source.state]}
                  </Badge>
                </div>
                {source.source === 'renpho' && <CsvUpload onAnswer={reload} />}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** "Subir CSV": the button opens the file picker, and choosing a file uploads it. */
function CsvUpload({ onAnswer }: { onAnswer: () => void }) {
  const [upload, setUpload] = useState<Upload>({ kind: 'idle' });
  const input = useRef<HTMLInputElement>(null);
  // The disabled button is not enough: a second file can arrive before React draws it.
  const busy = useRef(false);
  const uploading = upload.kind === 'uploading';

  async function send(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Emptied, so that choosing the same file again is a change.
    event.target.value = '';
    if (!file || busy.current) return;
    busy.current = true;
    setUpload({ kind: 'uploading' });
    try {
      setUpload({ kind: 'done', text: uploadSummary(await uploadRenphoCsv(file)) });
    } catch (error) {
      setUpload({ kind: 'failed', text: uploadError(error) });
    } finally {
      busy.current = false;
      // Also after a failure: the API keeps it as the state of the scale.
      onAnswer();
    }
  }

  return (
    <>
      <input ref={input} type="file" accept=".csv,text/csv" aria-label="Archivo CSV de la báscula" hidden onChange={send} />
      {/* Not `disabled`, which would take the focus away: it only looks and reads as disabled. */}
      <Button
        variant="outline"
        className="self-start aria-disabled:pointer-events-none aria-disabled:opacity-50"
        aria-disabled={uploading}
        onClick={() => !busy.current && input.current?.click()}
      >
        {/* The button says it in words. */}
        {uploading && <Spinner aria-hidden="true" />}
        {uploading ? 'Subiendo…' : 'Subir CSV'}
      </Button>
      {/* Always there, so that a screen reader hears what appears in it. */}
      <p
        role="status"
        className={
          upload.kind === 'done' ? 'rounded-field bg-secondary px-3 py-2 text-sm leading-normal text-secondary-foreground' : 'sr-only'
        }
      >
        {uploading && 'Subiendo…'}
        {upload.kind === 'done' && upload.text}
      </p>
      {upload.kind === 'failed' && (
        <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm leading-normal text-destructive-foreground">
          {upload.text}
        </p>
      )}
    </>
  );
}
