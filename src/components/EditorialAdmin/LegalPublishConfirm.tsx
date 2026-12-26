import { Button, ButtonLink } from '@/components/Button';
import { opsEditorialContentCopy } from '@/lib/copy/opsEditorialContent';
import { legalDocLabel, legalVersionPath } from '@/lib/editorialLegal';
import type { LegalDocument } from '@/lib/legal';
import type { FormAction } from '@/lib/opsForm';
import styles from './EditorialAdmin.module.css';

const copy = opsEditorialContentCopy.legal;

export type LegalPublishConfirmProps = {
  /** The draft as saved: what the confirm button publishes. */
  version: Pick<LegalDocument, 'id' | 'doc' | 'version' | 'title' | 'body'>;
  publish: FormAction;
};

/** The second step of publishing a draft, in place of its editor. */
export function LegalPublishConfirm({
  version,
  publish,
}: LegalPublishConfirmProps) {
  return (
    <form
      action={publish}
      className={styles.form}
      aria-labelledby="publish-confirm-title"
    >
      <h2 id="publish-confirm-title">
        {copy.confirm.heading(legalDocLabel(version.doc), version.version)}
      </h2>
      <dl className={styles.savedTitle}>
        <dt>{copy.fields.title}</dt>
        <dd>{version.title}</dd>
      </dl>
      <p>{copy.publishHint}</p>
      <input type="hidden" name="doc" value={version.doc} />
      <input type="hidden" name="id" value={version.id} />
      <input type="hidden" name="title" value={version.title} />
      <input type="hidden" name="body" value={JSON.stringify(version.body)} />
      <div className={styles.actions}>
        <Button type="submit" name="intent" value="publish">
          {copy.confirm.submit}
        </Button>
        <ButtonLink
          href={legalVersionPath(version.doc, version.id)}
          variant="secondary"
        >
          {copy.confirm.keep}
        </ButtonLink>
      </div>
    </form>
  );
}
