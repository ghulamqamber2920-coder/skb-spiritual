# Rohani Studio CMS

The owner admin includes Design → Visual layout builder, Website content → Import HTML,
and Marketing & account → Website leads.

The builder keeps existing designs until a custom layout is started. Select a header,
footer, section or page, add elements, nest containers, and drag elements within their
container to reorder them. Use the preview controls for desktop, tablet, mobile and
English/Urdu. Built-in menu and theme editors remain available. Custom layouts can use
saved templates. New homepage sections start hidden. Enable them in Homepage editor
when ready.

Forms and popups can open WhatsApp or send consented submissions to the leads inbox.
Inbox mode requires the updated Firestore rules. The inbox displays and exports the
latest 500 submissions. Public submissions incur Firestore writes and can attract
spam. Configure abuse monitoring and review Firebase App Check before enabling inbox
forms publicly. The owner can delete individual leads.

Undo and redo cover the current editing session until a save or other server operation.
The dashboard can restore the previous published version to the draft. A full
multi-version archive is not included.

## Release

Run npm test, npm run typecheck, npm run lint and npm run build with the production
FIREBASE_WEB_API_KEY configured. The build needs the public Firebase Web key.

Deploy the updated firestore.rules to skb-spiritual with an authorized Firebase CLI
session using firebase deploy --only firestore:rules --project skb-spiritual.
The Hosting workflow is .github/workflows/firebase-hosting-live.yml. Push the
reviewed source to the repository's main branch and run the workflow from GitHub
Actions with the revision left blank to build and release the current publication.
The existing workflow requires its configured Firebase credentials and Web key.
Do not publish a custom layout before the updated Hosting code is deployed.
