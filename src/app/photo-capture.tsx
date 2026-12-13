'use client';
import { useState } from 'react';
import {
  photoCategories,
  type Album,
  type Attribution,
  type Category,
  type PhotoSubject,
  type ServicePhoto,
} from '../operations/service-photo-contract';
import { photoType, uploadPhoto, type UploadStep } from '../client/service-photos';
import { saveOwnerRecord, type OwnerSession } from '../client/owner-records';
import type { OwnerWork } from './owner-action';

export const categoryNames: Record<Category, string> = {
  condition: 'Condition',
  before: 'Before work',
  damage: 'Damage',
  during: 'In progress',
  after: 'After work',
  problem: 'Problem',
};
const steps: Record<UploadStep, string> = {
  checking: 'Checking file',
  reserving: 'Reserving upload',
  uploading: 'Uploading original',
  verifying: 'Verifying photo',
};
export function photoBytes(size: number) {
  return size < 1048576 ? Math.max(1, Math.round(size / 1024)) + ' KB' : (size / 1048576).toFixed(1) + ' MB';
}

type CaptureProps = {
  album: Album;
  work: OwnerWork;
  edit?: ServicePhoto;
  replace?: ServicePhoto;
  refresh: (session: OwnerSession) => Promise<void>;
  done: () => void;
};
function captureSubject({ request }: Album, prior?: ServicePhoto): PhotoSubject {
  const { scope, target } = request;
  const subject = prior?.version.subject;
  return {
    leadId: subject?.leadId ?? (scope === 'lead' ? target : null),
    familyId: subject?.familyId ?? (scope === 'quote' ? target : null),
    jobId: scope === 'job' || scope === 'related' ? target : (subject?.jobId ?? null),
    jobVehicleId: subject?.jobVehicleId ?? null,
    jobWide: subject?.jobWide ?? false,
  };
}
function attribution(form: HTMLFormElement, subject: PhotoSubject): Attribution {
  const data = new FormData(form);
  const assignment = data.get('assignment');
  const caption = String(data.get('caption') ?? '').trim() || null;
  const category = data.get('category') as Category;
  const changes = assignment
    ? {
        jobVehicleId: assignment === 'job-wide' ? null : String(assignment),
        jobWide: assignment === 'job-wide',
      }
    : {};
  return { category, caption, subject: { ...subject, ...changes } };
}
export function PhotoCapture({ album, work, edit, replace, refresh, done }: CaptureProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [issue, setIssue] = useState('');
  const prior = edit ?? replace;
  const subject = captureSubject(album, prior);
  const assigning = album.request.scope === 'related';
  const choose = (input: HTMLInputElement) => {
    const next = Array.from(input.files ?? []);
    input.value = '';
    if (!next.length) return;
    if (next.some((file) => !photoType(file))) {
      setIssue('Choose JPG, PNG or HEIC photos up to 25 MB each. No files were added.');
      return;
    }
    if (files.length + next.length > 12) {
      setIssue('Add up to 12 photos at a time. Finish this batch first.');
      return;
    }
    setFiles((current) => [...current, ...next]);
    setIssue('');
  };
  function submit(form: HTMLFormElement) {
    const data = attribution(form, subject);
    if (work.blocked) return;
    const values = new FormData(form);
    const reason = String(values.get('reason') ?? '').trim();
    if (edit && !reason) {
      setIssue('Explain what changed before saving.');
      return;
    }
    if (!edit && !files.length) {
      setIssue('Choose a photo first.');
      return;
    }
    const device = values.has('device');
    setIssue('');
    void work.run(edit ? 'Saving photo details…' : 'Preparing upload…', async (session, progress) => {
      if (edit) {
        await saveOwnerRecord(session, {
          topic: 'photo',
          body: {
            action: 'edit',
            photoId: edit.photoId,
            revision: edit.version.revision,
            detail: data,
            reason,
          },
        });
        await refresh(session);
        done();
        return assigning ? 'Photo attached. The earlier link is preserved.' : 'Photo details saved.';
      }
      let finished = 0,
        accepted = 0;
      try {
        for (const file of files) {
          const when =
            file.lastModified > 0 && Number.isFinite(new Date(file.lastModified).getTime())
              ? new Date(file.lastModified).toISOString()
              : null;
          const result = await uploadPhoto(
            session,
            file,
            data,
            (step) => progress(steps[step] + ' · ' + (finished + 1) + ' of ' + files.length),
            undefined,
            device ? when : null,
          );
          finished++;
          setFiles(files.slice(finished));
          if (result.version.state !== 'available') break;
          accepted++;
        }
      } catch (error) {
        // A lost reply may already have committed. Refresh the queue and remove this
        // file from the batch so it cannot accidentally become a second reservation.
        setFiles(files.slice(finished + 1));
        if (!session.signal.aborted) await refresh(session).catch(() => undefined);
        throw error;
      }
      await refresh(session);
      if (accepted !== files.length)
        return 'Stopped at photo ' + finished + '. Review the failed or quarantined upload below.';
      done();
      return accepted === 1 ? 'Photo verified and saved.' : accepted + ' photos verified and saved.';
    });
  }
  const vehicles = album.vehicles;
  const selection = subject.jobWide
    ? 'job-wide'
    : (subject.jobVehicleId ?? (vehicles.length === 1 ? vehicles[0]?.id : ''));
  return (
    <form
      className="photo-capture"
      aria-label={edit ? 'Change photo details' : 'Add photos'}
      onSubmit={(event) => {
        event.preventDefault();
        submit(event.currentTarget);
      }}
    >
      <fieldset disabled={work.blocked}>
        <legend>
          {assigning
            ? 'Attach to this job'
            : edit
              ? 'Edit photo details'
              : replace
                ? 'New upload'
                : 'Add photos'}
        </legend>
        {vehicles.length > 0 && (
          <label>
            Assign to
            <select required name="assignment" defaultValue={selection}>
              <option value="">Choose the vehicle or whole job</option>
              {vehicles.map((v, index) => (
                <option key={v.id} value={v.id}>
                  {index + 1}. {v.label}
                </option>
              ))}
              <option value="job-wide">Whole job · no specific vehicle</option>
            </select>
          </label>
        )}
        <label>
          Category
          <select
            name="category"
            defaultValue={prior?.version.category ?? (subject.jobId ? 'before' : 'condition')}
          >
            {photoCategories.map((item) => (
              <option key={item} value={item}>
                {categoryNames[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="photo-span">
          Caption (optional)
          <input
            name="caption"
            maxLength={500}
            defaultValue={prior?.version.caption ?? ''}
            placeholder="Where to look or what changed"
          />
        </label>
        {edit ? (
          <label className="photo-span">
            Reason for this change
            <input name="reason" required maxLength={600} />
          </label>
        ) : (
          <>
            <p className="field-help photo-span">
              JPG, PNG or HEIC, up to 25 MB each. All selected photos share these details.
            </p>
            {(['camera', 'library'] as const).map((source) => (
              <label key={source} className="photo-picker">
                {source === 'camera' ? 'Take photo' : 'Choose photos'}
                <input
                  type="file"
                  aria-label={source === 'camera' ? 'Take photo' : 'Choose photos'}
                  accept="image/jpeg,image/png,image/heic,.heic"
                  capture={source === 'camera' ? 'environment' : undefined}
                  multiple={source === 'library'}
                  onChange={(event) => choose(event.currentTarget)}
                />
              </label>
            ))}
            {files.length > 0 && (
              <ol className="photo-selections photo-span">
                {files.map((file, i) => (
                  <li key={i}>
                    <span>
                      {file.name} · {photoBytes(file.size)}
                    </span>
                    <button
                      type="button"
                      className="secondary"
                      aria-label={'Remove photo ' + (i + 1)}
                      onClick={() => setFiles(files.filter((_, index) => i !== index))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <label className="photo-device photo-span">
              <input type="checkbox" name="device" defaultChecked />
              Use file dates as estimated capture times
            </label>
          </>
        )}
      </fieldset>
      {issue && <p role="alert">{issue}</p>}
      <div className="photo-tools">
        <button type="submit" disabled={work.blocked}>
          {assigning
            ? 'Attach photo'
            : edit
              ? 'Save photo details'
              : files.length > 1
                ? 'Upload ' + files.length + ' photos'
                : 'Upload photo'}
        </button>
        <button type="button" className="secondary" disabled={work.inFlight} onClick={done}>
          Cancel
        </button>
      </div>
    </form>
  );
}
