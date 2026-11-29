import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { fieldErrors } from '../../../shared/api/errors';
import { ErrorMessage } from '../../../shared/components/ErrorMessage';
import { Modal } from '../../../shared/components/Modal';
import { TextField } from '../../../shared/components/TextField';
import { useForm, type FieldErrors } from '../../../shared/hooks/useForm';
import { createEvent, type EventWithVenue } from '../../events';
import type { Venue } from '../../venues';
import { fromDateTimeLocalValue } from '../utils/datetime';

interface EventFormModalProps {
  open: boolean;
  venues: Venue[];
  onClose: () => void;
  onSaved: (event: EventWithVenue) => void;
}

type EventFormValues = {
  title: string;
  organizer: string;
  venueId: string;
  startsAt: string;
  endsAt: string;
  description: string;
};

const EMPTY_VALUES: EventFormValues = {
  title: '',
  organizer: '',
  venueId: '',
  startsAt: '',
  endsAt: '',
  description: '',
};

function validateEventForm(values: EventFormValues): FieldErrors<EventFormValues> {
  const errors: FieldErrors<EventFormValues> = {};
  const title = values.title.trim();
  const organizer = values.organizer.trim();
  const description = values.description.trim();

  if (!title) {
    errors.title = 'Enter an event title.';
  } else if (title.length > 150) {
    errors.title = 'Event title must be at most 150 characters.';
  }

  if (!organizer) {
    errors.organizer = 'Enter an organizer name.';
  } else if (organizer.length > 120) {
    errors.organizer = 'Organizer name must be at most 120 characters.';
  }

  if (!values.venueId) {
    errors.venueId = 'Select a venue.';
  }

  const startIso = fromDateTimeLocalValue(values.startsAt);
  const endIso = fromDateTimeLocalValue(values.endsAt);
  if (!startIso) {
    errors.startsAt = 'Enter a valid start date and time.';
  }
  if (!endIso) {
    errors.endsAt = 'Enter a valid end date and time.';
  } else if (startIso && Date.parse(endIso) <= Date.parse(startIso)) {
    errors.endsAt = 'End date and time must be later than start date and time.';
  }

  if (!description) {
    errors.description = 'Enter an event description.';
  } else if (description.length > 2000) {
    errors.description = 'Description must be at most 2000 characters.';
  }

  return errors;
}

/**
 * Create-event dialog (ES-18). Events are always created IN_PLANNING; they are
 * published from the events list once at least one ticket type exists (ES-20).
 * Editing events is not part of the specification, so there is no edit mode.
 */
export function EventFormModal({
  open,
  venues,
  onClose,
  onSaved,
}: EventFormModalProps) {
  const titleId = useId();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const defaultVenueIdRef = useRef(venues[0]?.id ?? '');
  defaultVenueIdRef.current = venues[0]?.id ?? '';

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const clearError = useCallback(() => setError(null), []);
  const form = useForm(EMPTY_VALUES, validateEventForm, clearError);
  const { reset } = form;

  useEffect(() => {
    if (!open) return;
    reset({ ...EMPTY_VALUES, venueId: defaultVenueIdRef.current });
    setError(null);
  }, [open, reset]);

  const serverFields = fieldErrors(error);
  const { error: venueError, ...venueControl } = form.bind('venueId');
  const { error: descriptionError, ...descriptionControl } = form.bind('description');

  const onSubmit = form.submit(async (values) => {
    if (busy) return;
    const startsAt = fromDateTimeLocalValue(values.startsAt);
    const endsAt = fromDateTimeLocalValue(values.endsAt);

    setBusy(true);
    setError(null);
    try {
      const saved = await createEvent({
        title: values.title,
        organizer: values.organizer,
        venueId: values.venueId,
        startsAt,
        endsAt,
        description: values.description,
      });
      onSaved(saved);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  });

  return (
    <Modal open={open} titleId={titleId} wide busy={busy} initialFocusRef={nameInputRef} onClose={onClose}>
      <div className="dialog__header">
        <h2 id={titleId} className="dialog__title">
          Create event
        </h2>
      </div>

      <form className="form" onSubmit={onSubmit} noValidate>
        <ErrorMessage error={error} />

        {venues.length === 0 && (
          <p className="notice">
            No venues exist yet. Create a venue first before scheduling an event.
          </p>
        )}

        <TextField
          id="event-name"
          inputRef={nameInputRef}
          label="Event title"
          placeholder="e.g. KPI Software Engineering Summit 2026"
          invalid={!!serverFields.title}
          {...form.bind('title')}
        />

        <TextField
          id="event-organizer"
          label="Organizer"
          placeholder="e.g. KPI Student Council"
          invalid={!!serverFields.organizer}
          {...form.bind('organizer')}
        />

        <div className="field-row">
          <div className="field">
            <label htmlFor="event-venue">Venue</label>
            <select
              id="event-venue"
              aria-invalid={Boolean(venueError || serverFields.venueId)}
              aria-describedby={venueError ? 'event-venue-error' : undefined}
              {...venueControl}
            >
              {venues.length === 0 && <option value="">No venues available</option>}
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.address})
                </option>
              ))}
            </select>
            {venueError && (
              <p id="event-venue-error" className="field__error">
                {venueError}
              </p>
            )}
          </div>

        </div>

        <div className="field-row">
          <TextField
            id="event-start"
            label="Starts at"
            type="datetime-local"
            invalid={!!serverFields.startsAt}
            {...form.bind('startsAt')}
          />
          <TextField
            id="event-end"
            label="Ends at"
            type="datetime-local"
            invalid={!!serverFields.endsAt}
            {...form.bind('endsAt')}
          />
        </div>

        <div className="field">
          <label htmlFor="event-description">Description</label>
          <textarea
            id="event-description"
            placeholder="Describe the agenda, speakers, and target audience…"
            aria-invalid={Boolean(descriptionError || serverFields.description)}
            aria-describedby={descriptionError ? 'event-description-error' : undefined}
            {...descriptionControl}
          />
          {descriptionError && (
            <p id="event-description-error" className="field__error">
              {descriptionError}
            </p>
          )}
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={busy || venues.length === 0}>
            {busy ? 'Saving…' : 'Create event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
