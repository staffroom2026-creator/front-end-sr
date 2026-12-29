import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiErrorMessage } from '../../services/api';
import { directoryData, pageSize } from './directory';
import './AdminDirectory.css';

const filtersFor = entity => ['All ' + entity, 'Active', 'Suspended', 'Recently Joined'];

export function DirectoryTabs({ entity, filter, onFilter }) {
  const filters = filtersFor(entity);
  function navigate(event, index) {
    const next = {
      ArrowRight: (index + 1) % filters.length,
      ArrowLeft: (index + filters.length - 1) % filters.length,
      Home: 0, End: filters.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
    onFilter(filters[next]);
  }

  return (
    <div role="tablist" aria-label={'Filter ' + entity.toLowerCase()}>
      {filters.map((name, i) => (
        <button type="button" role="tab" key={name} aria-selected={filter === name}
          tabIndex={filter === name ? 0 : -1} aria-controls="directory-results" id={`directory-filter-${i}`}
          onClick={() => onFilter(name)} onKeyDown={event => navigate(event, i)}>{name}</button>
      ))}
    </div>
  );
}

export function DirectoryPages({ page, pages, onPage }) {
  const first = Math.max(1, Math.min(page - 1, pages - 2));
  const numbers = Array.from({ length: Math.min(pages, 3) }, (_, i) => first + i);
  return (
    <nav aria-label="Pages">
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={14} /></button>
      {first > 1 && <button type="button" onClick={() => onPage(1)}>1</button>}
      {first > 2 && <span>…</span>}
      {numbers.map(n => (
        <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
      ))}
      {first + 2 < pages && <span>…</span>}
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={14} /></button>
    </nav>
  );
}

export function DirectoryTable({
  entity, filter, columns, loading, error, onRetry, page, pages, total, onPage, children,
}) {
  const start = (page - 1) * pageSize;
  const count = children.length;
  const name = entity.toLowerCase();
  return (
    <div id="directory-results" role="tabpanel" aria-labelledby={`directory-filter-${filtersFor(entity).indexOf(filter)}`}
      className="ia-dir-results" tabIndex={0} aria-busy={loading}>
      <table aria-label={entity}>
        <thead><tr>
          {columns.map(title => <th scope="col" key={title}>{title === 'Date Joined' ? <>Date<br />Joined</> : title}</th>)}
        </tr></thead>
        <tbody>
          {loading || error || !count ? (
            <tr><td className="ia-dir-message" colSpan={columns.length}>
              {loading ? `Loading ${name}…` : error ? (
                <div role="alert">{error} <button type="button" onClick={onRetry}>Try again</button></div>
              ) : `No ${name} match these filters.`}
            </td></tr>
          ) : children}
        </tbody>
      </table>
      {!loading && !error && (
        <footer>
          <span aria-live="polite">
            Showing {count ? start + 1 : 0} to {start + count}
            {total == null ? ' matches' : ` of ${total} ${total === 1 ? 'entry' : 'entries'}`}
          </span>
          <DirectoryPages page={page} pages={pages} onPage={onPage} />
        </footer>
      )}
    </div>
  );
}

export function AccountStatusAction({ entity, name, status, update, onChange }) {
  const dialog = useRef(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const suspended = status === 'Suspended';
  const action = (suspended ? 'Activate ' : 'Suspend ') + entity;

  async function submit(event) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get('reason').trim();
    if (!reason) return setError('Enter a reason to continue.');
    if (saving) return;
    const status = suspended ? 'active' : 'suspended';
    setSaving(true);
    setError('');
    try {
      directoryData(await update({ status, reason }));
      dialog.current?.close();
      onChange(status);
    } catch (err) {
      setError(apiErrorMessage(err, 'Unable to update the account status.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ia-dir-action" data-status={status}>
      <button type="button" onClick={() => dialog.current.showModal()}>{action}</button>
      <dialog ref={dialog} aria-labelledby="account-status-title"
        onCancel={event => { if (saving) event.preventDefault(); }}
        onClose={event => { event.currentTarget.querySelector('form').reset(); setError(''); }}>
        <form onSubmit={submit}>
          <h2 id="account-status-title">{action}</h2>
          <p>{name}</p>
          <label>Reason for {suspended ? 'activation' : 'suspension'}
            <textarea name="reason" rows={3} required maxLength={5000} disabled={saving} />
          </label>
          {error && <p role="alert">{error}</p>}
          <div>
            <button type="button" disabled={saving} onClick={() => dialog.current.close()}>Cancel</button>
            <button type="submit" disabled={saving}>{saving ? 'Saving…' : action}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
