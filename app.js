import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDrNp9MKu2Xqc1Yz5_uoftZtYvl97YWMkE",
  authDomain: "ecra-residents.firebaseapp.com",
  projectId: "ecra-residents",
  storageBucket: "ecra-residents.firebasestorage.app",
  messagingSenderId: "232463762013",
  appId: "1:232463762013:web:1112117f861d904570c3b4"
};

const dict = window.ecraDict;
const data = {
  members: [],
  services: [],
  payments: [],
  paymentNotes: [],
  paymentSettings: null,
  admin3: null,
  adminLog: [],
  emergencyNumbers: [],
  updates: []
};
let user = null;
let editTarget = null;
let lang = "en";
let authApi;
let secondaryAuth;
let firestore;
let authStateVersion = 0;
let armedDelete = "";
let pendingPaymentQrData = "";
let thirdAdminUnsubscribe;

Object.assign(dict.en, {
  admin3ManagementTitle: "Manage Admin 3",
  admin3Name: "Admin 3 name",
  admin3Email: "Admin 3 email",
  admin3EmailPlaceholder: "New login email address",
  mainAdminPassword: "Re-enter your password",
  addAdmin3: "Add Admin 3",
  updateAdmin3Name: "Update name",
  replaceAdmin3Login: "Replace login",
  removeAdmin3: "Remove Admin 3",
  sendAdmin3Reset: "Send password reset email",
  admin3LogTitle: "Admin 3 change history",
  admin3LogWhen: "Time",
  admin3LogWho: "Changed by",
  admin3LogAction: "Action",
  admin3LogOld: "Previous Admin 3",
  admin3LogNew: "New Admin 3",
  admin3None: "No Admin 3 is currently assigned.",
  admin3ConfirmAdd: "Create and assign this Admin 3 login?",
  admin3ConfirmName: "Update Admin 3's name?",
  admin3ConfirmReplace: "Replace the Admin 3 login? The previous login will lose admin access.",
  admin3ConfirmRemove: "Remove Admin 3? The current login will lose admin access.",
  admin3PasswordRequired: "Re-enter your main admin password to continue.",
  admin3FieldsRequired: "Enter a name and a valid email address.",
  admin3AlreadyAssigned: "Admin 3 is already assigned.",
  admin3NotAssigned: "There is no Admin 3 login to change.",
  admin3Saved: "Admin 3 changes saved.",
  admin3ResetSent: "Password reset email sent to Admin 3.",
  admin3ResetFailed: "Admin 3 was saved, but the password reset email could not be sent. Use the resend button.",
  admin3SaveFailed: "Could not save the Admin 3 change.",
  admin3CleanupFailed: "The change was not saved, and the new login could not be deleted. Remove it manually from Firebase Authentication.",
  admin3RefreshFailed: "The Admin 3 change was saved, but the admin data could not be refreshed.",
  admin3Revoked: "Admin 3 access has been removed.",
  admin3MonitorFailed: "Admin access could not be verified. You have been signed out.",
  admin3AdminOnly: "Only a main admin can manage Admin 3.",
  noAdminChanges: "No Admin 3 changes have been recorded.",
  admin3EmailMustDiffer: "Use a different email address to replace the login.",
  admin3ActionAdd: "Added",
  admin3ActionReplace: "Login replaced",
  admin3ActionUpdateName: "Name updated",
  admin3ActionRemove: "Removed",
  admin3SecondarySignOutFailed: "The secondary account could not be signed out in this browser."
});
Object.assign(dict.ml, {
  admin3ManagementTitle: "അഡ്മിൻ 3 നിയന്ത്രിക്കുക",
  admin3Name: "അഡ്മിൻ 3 പേര്",
  admin3Email: "അഡ്മിൻ 3 ഇമെയിൽ",
  admin3EmailPlaceholder: "പുതിയ ലോഗിൻ ഇമെയിൽ വിലാസം",
  mainAdminPassword: "നിങ്ങളുടെ പാസ്‌വേഡ് വീണ്ടും നൽകുക",
  addAdmin3: "അഡ്മിൻ 3 ചേർക്കുക",
  updateAdmin3Name: "പേര് അപ്‌ഡേറ്റ് ചെയ്യുക",
  replaceAdmin3Login: "ലോഗിൻ മാറ്റിസ്ഥാപിക്കുക",
  removeAdmin3: "അഡ്മിൻ 3 നീക്കം ചെയ്യുക",
  sendAdmin3Reset: "പാസ്‌വേഡ് റീസെറ്റ് ഇമെയിൽ അയയ്ക്കുക",
  admin3LogTitle: "അഡ്മിൻ 3 മാറ്റങ്ങളുടെ ചരിത്രം",
  admin3LogWhen: "സമയം",
  admin3LogWho: "മാറ്റം വരുത്തിയത്",
  admin3LogAction: "നടപടി",
  admin3LogOld: "മുൻ അഡ്മിൻ 3",
  admin3LogNew: "പുതിയ അഡ്മിൻ 3",
  admin3None: "നിലവിൽ അഡ്മിൻ 3 നിയോഗിച്ചിട്ടില്ല.",
  admin3ConfirmAdd: "ഈ അഡ്മിൻ 3 ലോഗിൻ സൃഷ്ടിച്ച് നിയോഗിക്കണോ?",
  admin3ConfirmName: "അഡ്മിൻ 3യുടെ പേര് അപ്‌ഡേറ്റ് ചെയ്യണോ?",
  admin3ConfirmReplace: "അഡ്മിൻ 3 ലോഗിൻ മാറ്റിസ്ഥാപിക്കണോ? പഴയ ലോഗിന് അഡ്മിൻ പ്രവേശനം നഷ്ടപ്പെടും.",
  admin3ConfirmRemove: "അഡ്മിൻ 3 നീക്കം ചെയ്യണോ? നിലവിലെ ലോഗിന് അഡ്മിൻ പ്രവേശനം നഷ്ടപ്പെടും.",
  admin3PasswordRequired: "തുടരാൻ പ്രധാന അഡ്മിൻ പാസ്‌വേഡ് വീണ്ടും നൽകുക.",
  admin3FieldsRequired: "പേരും സാധുവായ ഇമെയിൽ വിലാസവും നൽകുക.",
  admin3AlreadyAssigned: "അഡ്മിൻ 3 ഇതിനകം നിയോഗിച്ചിട്ടുണ്ട്.",
  admin3NotAssigned: "മാറ്റാൻ അഡ്മിൻ 3 ലോഗിൻ ഇല്ല.",
  admin3Saved: "അഡ്മിൻ 3 മാറ്റങ്ങൾ സേവ് ചെയ്തു.",
  admin3ResetSent: "അഡ്മിൻ 3യ്ക്ക് പാസ്‌വേഡ് റീസെറ്റ് ഇമെയിൽ അയച്ചു.",
  admin3ResetFailed: "അഡ്മിൻ 3 സേവ് ചെയ്തു, പക്ഷേ റീസെറ്റ് ഇമെയിൽ അയയ്ക്കാനായില്ല. വീണ്ടും അയയ്ക്കുക.",
  admin3SaveFailed: "അഡ്മിൻ 3 മാറ്റം സേവ് ചെയ്യാനായില്ല.",
  admin3CleanupFailed: "മാറ്റം സേവ് ചെയ്തില്ല; പുതിയ ലോഗിൻ നീക്കം ചെയ്യാനും കഴിഞ്ഞില്ല. Firebase Authentication-ൽ നിന്ന് അത് സ്വമേധയാ നീക്കം ചെയ്യുക.",
  admin3RefreshFailed: "അഡ്മിൻ 3 മാറ്റം സേവ് ചെയ്തു, പക്ഷേ അഡ്മിൻ വിവരങ്ങൾ പുതുക്കാനായില്ല.",
  admin3Revoked: "അഡ്മിൻ 3 പ്രവേശനം നീക്കം ചെയ്തു.",
  admin3MonitorFailed: "അഡ്മിൻ പ്രവേശനം പരിശോധിക്കാനായില്ല. നിങ്ങളെ സൈൻ ഔട്ട് ചെയ്തു.",
  admin3AdminOnly: "പ്രധാന അഡ്മിന് മാത്രമേ അഡ്മിൻ 3 നിയന്ത്രിക്കാനാകൂ.",
  noAdminChanges: "അഡ്മിൻ 3 മാറ്റങ്ങളൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.",
  admin3EmailMustDiffer: "ലോഗിൻ മാറ്റിസ്ഥാപിക്കാൻ മറ്റൊരു ഇമെയിൽ വിലാസം നൽകുക.",
  admin3ActionAdd: "ചേർത്തു",
  admin3ActionReplace: "ലോഗിൻ മാറ്റി",
  admin3ActionUpdateName: "പേര് അപ്‌ഡേറ്റ് ചെയ്തു",
  admin3ActionRemove: "നീക്കം ചെയ്തു",
  admin3SecondarySignOutFailed: "ഈ ബ്രൗസറിൽ നിന്ന് സെക്കൻഡറി അക്കൗണ്ട് സൈൻ ഔട്ട് ചെയ്യാനായില്ല."
});

Object.assign(dict.en, {
  paymentDesc: "Pay your monthly contribution and check your family's payment status.",
  paymentInstructions: "After paying, send a screenshot on WhatsApp with your house number. The admin will verify and update your status.",
  paymentSettings: "Payment settings",
  whatsappNumber: "WhatsApp number",
  mobileNumber: "Mobile number",
  upiId: "UPI ID",
  amount: "Monthly amount (INR)",
  qrImage: "QR image (PNG or JPEG)",
  chooseQr: "Choose QR image",
  qrMissing: "Payment QR has not been set up yet. Please contact the administrator.",
  qrPreviewAlt: "Payment QR preview",
  savePaymentSettings: "Save payment settings",
  confirmPaymentSettings: "Save these payment settings?",
  paymentSettingsSaved: "Payment settings saved.",
  invalidPaymentSettings: "Enter valid phone numbers, UPI ID and a positive amount.",
  invalidQr: "Choose a valid PNG or JPEG image for the QR code.",
  qrTooLarge: "The QR image could not be reduced below 200 KB while keeping enough detail to scan.",
  processingQr: "Processing QR image...",
  qrReady: "QR image is ready for preview.",
  paymentDetails: "Payment details",
  sendScreenshot: "Send screenshot on WhatsApp",
  paymentInstruction: "After paying, send a screenshot on WhatsApp with your house number. The admin will verify and update your status.",
  overdue: "Overdue",
  overdueMonths: "Earlier pending months",
  adminNote: "Admin note (date or reference number)",
  saveNote: "Save note",
  noteSaved: "Admin note saved.",
  confirmPaymentNote: "Save this private admin note?",
  noPaymentSettings: "Payment details are not configured yet.",
  noEarlierPending: "No earlier pending months."
});
Object.assign(dict.ml, {
  paymentDesc: "പ്രതിമാസ സംഭാവന അടയ്ക്കാനും നിങ്ങളുടെ കുടുംബത്തിന്റെ പേയ്‌മെന്റ് നില പരിശോധിക്കാനും.",
  paymentInstructions: "പണമടച്ച ശേഷം, വീടിന്റെ നമ്പർ സഹിതം സ്ക്രീൻഷോട്ട് വാട്ട്‌സ്ആപ്പിൽ അയയ്ക്കുക. അഡ്മിൻ പരിശോധിച്ച് നിങ്ങളുടെ നില അപ്‌ഡേറ്റ് ചെയ്യും.",
  paymentSettings: "പേയ്‌മെന്റ് ക്രമീകരണങ്ങൾ",
  whatsappNumber: "വാട്ട്‌സ്ആപ്പ് നമ്പർ",
  mobileNumber: "മൊബൈൽ നമ്പർ",
  upiId: "UPI ഐഡി",
  amount: "പ്രതിമാസ തുക (INR)",
  qrImage: "QR ചിത്രം (PNG അല്ലെങ്കിൽ JPEG)",
  chooseQr: "QR ചിത്രം തിരഞ്ഞെടുക്കുക",
  qrMissing: "പേയ്‌മെന്റ് QR ഇതുവരെ സജ്ജീകരിച്ചിട്ടില്ല. അഡ്മിനുമായി ബന്ധപ്പെടുക.",
  qrPreviewAlt: "പേയ്‌മെന്റ് QR പ്രിവ്യൂ",
  savePaymentSettings: "പേയ്‌മെന്റ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്യുക",
  confirmPaymentSettings: "ഈ പേയ്‌മെന്റ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്യട്ടേ?",
  paymentSettingsSaved: "പേയ്‌മെന്റ് ക്രമീകരണങ്ങൾ സേവ് ചെയ്തു.",
  invalidPaymentSettings: "ശരിയായ ഫോൺ നമ്പറുകൾ, UPI ഐഡി, പൂജ്യത്തേക്കാൾ കൂടുതലുള്ള തുക എന്നിവ നൽകുക.",
  invalidQr: "QR കോഡിനായി സാധുവായ PNG അല്ലെങ്കിൽ JPEG ചിത്രം തിരഞ്ഞെടുക്കുക.",
  qrTooLarge: "സ്കാൻ ചെയ്യാൻ മതിയായ വ്യക്തത നിലനിർത്തി QR ചിത്രം 200 KB-ൽ താഴെയാക്കാനായില്ല.",
  processingQr: "QR ചിത്രം തയ്യാറാക്കുന്നു...",
  qrReady: "QR ചിത്രം പ്രിവ്യൂവിന് തയ്യാറാണ്.",
  paymentDetails: "പേയ്‌മെന്റ് വിവരങ്ങൾ",
  sendScreenshot: "സ്ക്രീൻഷോട്ട് വാട്ട്‌സ്ആപ്പിൽ അയയ്ക്കുക",
  paymentInstruction: "പണമടച്ച ശേഷം, വീടിന്റെ നമ്പർ സഹിതം സ്ക്രീൻഷോട്ട് വാട്ട്‌സ്ആപ്പിൽ അയയ്ക്കുക. അഡ്മിൻ പരിശോധിച്ച് നിങ്ങളുടെ നില അപ്‌ഡേറ്റ് ചെയ്യും.",
  overdue: "കുടിശ്ശിക",
  overdueMonths: "മുൻ മാസങ്ങളിലെ കുടിശ്ശിക",
  adminNote: "അഡ്മിൻ കുറിപ്പ് (തീയതി അല്ലെങ്കിൽ റഫറൻസ് നമ്പർ)",
  saveNote: "കുറിപ്പ് സേവ് ചെയ്യുക",
  noteSaved: "അഡ്മിൻ കുറിപ്പ് സേവ് ചെയ്തു.",
  confirmPaymentNote: "ഈ സ്വകാര്യ അഡ്മിൻ കുറിപ്പ് സേവ് ചെയ്യട്ടേ?",
  noPaymentSettings: "പേയ്‌മെന്റ് വിവരങ്ങൾ ഇതുവരെ ക്രമീകരിച്ചിട്ടില്ല.",
  noEarlierPending: "മുൻ മാസങ്ങളിൽ കുടിശ്ശികയില്ല."
});
Object.assign(dict.en, {
  emergencyNumbers: "Emergency Numbers",
  emergencyNumbersDesc: "Quickly call emergency and essential services.",
  emergencyNumberNameEn: "Service name (English)",
  emergencyNumberNameMl: "Service name (Malayalam, optional)",
  emergencyNumberPhone: "Phone number",
  emergencyNumberCall: "Call",
  emergencyNumberAdd: "Add emergency number",
  emergencyNumberManage: "Manage emergency numbers",
  emergencyNumberEmpty: "No emergency numbers have been added yet.",
  emergencyNumberInvalidName: "Enter the service name in English.",
  emergencyNumberInvalidPhone: "Enter a phone number with 3–25 allowed characters and at least one digit.",
  emergencyNumberSaved: "Emergency number saved.",
  emergencyNumberDeleted: "Emergency number deleted.",
  emergencyNumberDeleteConfirm: "Delete emergency number for {name}?"
});
Object.assign(dict.ml, {
  emergencyNumbers: "അടിയന്തര നമ്പറുകൾ",
  emergencyNumbersDesc: "അടിയന്തരവും അത്യാവശ്യവുമായ സേവനങ്ങളെ വേഗത്തിൽ വിളിക്കുക.",
  emergencyNumberNameEn: "സേവനത്തിന്റെ പേര് (ഇംഗ്ലീഷ്)",
  emergencyNumberNameMl: "സേവനത്തിന്റെ പേര് (മലയാളം, ഐച്ഛികം)",
  emergencyNumberPhone: "ഫോൺ നമ്പർ",
  emergencyNumberCall: "വിളിക്കുക",
  emergencyNumberAdd: "അടിയന്തര നമ്പർ ചേർക്കുക",
  emergencyNumberManage: "അടിയന്തര നമ്പറുകൾ നിയന്ത്രിക്കുക",
  emergencyNumberEmpty: "അടിയന്തര നമ്പറുകൾ ഇതുവരെ ചേർത്തിട്ടില്ല.",
  emergencyNumberInvalidName: "സേവനത്തിന്റെ ഇംഗ്ലീഷ് പേര് നൽകുക.",
  emergencyNumberInvalidPhone: "അനുവദിച്ച 3–25 അക്ഷരങ്ങളും കുറഞ്ഞത് ഒരു അക്കവും ഉള്ള ഫോൺ നമ്പർ നൽകുക.",
  emergencyNumberSaved: "അടിയന്തര നമ്പർ സേവ് ചെയ്തു.",
  emergencyNumberDeleted: "അടിയന്തര നമ്പർ നീക്കം ചെയ്തു.",
  emergencyNumberDeleteConfirm: "{name} എന്ന അടിയന്തര നമ്പർ നീക്കം ചെയ്യട്ടേ?"
});

Object.assign(dict.en, {
  loginHelp: "Sign in with your email address and password.",
  emailAddress: "Email address",
  usernameLabel: "Username (display label)",
  forgotPassword: "Forgot password?",
  emailRequired: "Enter your email address first.",
  resetSent: "Password reset email sent. Check your inbox.",
  resetError: "Could not send the password reset email. Check the address and try again.",
  signOutError: "Could not sign out. Please try again.",
  familyUnlinked: "Your account is not linked to a family record. Contact the association administrator.",
  authUnavailable: "Firebase is not ready. Please try again shortly.",
  dataUnavailable: "Could not load community data. Please try again later.",
  saveError: "Could not save the change.",
  deleteError: "Could not delete the record.",
  adminHint: "Family and community data are securely loaded from Firebase. Only the active administrator can make changes.",
  loginError: "Email or password is incorrect.",
  familyUid: "Firebase Auth UID",
  familyUidHelp: "The linked Firebase Auth UID cannot be changed.",
  linkedEmail: "Account email",
  familyInitialPassword: "Initial password",
  familyInitialPasswordHelp: "At least 8 characters. Used only to create the login; it is never stored in the family record.",
  familyEmailInvalid: "Enter a valid family email address.",
  familyPasswordTooShort: "The initial password must be at least 8 characters.",
  familyEmailAlreadyInUse: "That email already has a Firebase login. Use the existing family record or choose another email.",
  familyLoginCreateFailed: "Could not create the family login. Check the email and try again.",
  familyLoginCleanupFailed: "The family record was not saved, and the new login could not be deleted. Remove it manually from Firebase Authentication.",
  familyDeleteConfirm: "Delete family \"{family}\" (primary member: {primary}) and all of its payments, admin notes, and directory entries? The login will remain in Firebase Authentication.",
  familyDeleteError: "Could not finish deleting this family. Its family record is kept until related records are removed; some related records may already be gone. Fix the issue and retry.",
  familyDeleteRefreshFailed: "The family was deleted, but the admin view could not refresh. Reload the page.",
  familyDeletedReminder: "Family deleted. Email: {email}. Delete this login manually in Firebase Authentication.",
  familyEmailNotRecorded: "No email recorded",
  familyResetButton: "Send password reset email",
  familyResetEmailMissing: "This family has no email address saved for password reset.",
  familyResetSent: "Password reset email sent to the family.",
  familyResetFailed: "Could not send the family's password reset email. Check the saved email address and try again.",
  familySavedRefreshFailed: "The family was saved, but the family list could not be refreshed. Reload the page.",
  familyProvisioningSignOutFailed: "The family was saved, but the secondary account could not be signed out in this browser.",
  membersFormat: "Members, one per line: name, age, profession, phone",
  houseNumber: "House number",
  wardNumber: "Ward number",
  relation: "Relation to primary member",
  qualification: "Educational qualification",
  fieldOfWork: "Occupation (field of work)",
  bloodGroup: "Blood group",
  age: "Age",
  primaryLabel: "Primary member",
  memberLabel: "Member",
  addMember: "+ Add member",
  removeMember: "Remove member",
  memberNameRequired: "Enter a name for each member with details.",
  selectRelation: "Select relation",
  selectBloodGroup: "Select blood group",
  relationSelf: "Self/primary",
  relationSpouse: "Spouse",
  relationSon: "Son",
  relationDaughter: "Daughter",
  relationFather: "Father",
  relationMother: "Mother",
  relationBrother: "Brother",
  relationSister: "Sister",
  relationOther: "Other",
  bloodAPlus: "A+",
  bloodAMinus: "A-",
  bloodBPlus: "B+",
  bloodBMinus: "B-",
  bloodABPlus: "AB+",
  bloodABMinus: "AB-",
  bloodOPlus: "O+",
  bloodOMinus: "O-",
  bloodUnknown: "Unknown"
});
Object.assign(dict.ml, {
  loginHelp: "നിങ്ങളുടെ ഇമെയിൽ വിലാസവും പാസ്‌വേഡും ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക.",
  emailAddress: "ഇമെയിൽ വിലാസം",
  usernameLabel: "യൂസർനെയിം (പ്രദർശന ലേബൽ)",
  forgotPassword: "പാസ്‌വേഡ് മറന്നോ?",
  emailRequired: "ആദ്യം ഇമെയിൽ വിലാസം നൽകുക.",
  resetSent: "പാസ്‌വേഡ് റീസെറ്റ് ഇമെയിൽ അയച്ചു. ഇൻബോക്സ് പരിശോധിക്കുക.",
  resetError: "പാസ്‌വേഡ് റീസെറ്റ് ഇമെയിൽ അയക്കാനായില്ല. വിലാസം പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.",
  signOutError: "ലോഗ്ഔട്ട് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.",
  familyUnlinked: "നിങ്ങളുടെ അക്കൗണ്ട് കുടുംബ രേഖയുമായി ബന്ധിപ്പിച്ചിട്ടില്ല. അസോസിയേഷൻ അഡ്മിനുമായി ബന്ധപ്പെടുക.",
  authUnavailable: "Firebase തയ്യാറായിട്ടില്ല. കുറച്ച് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.",
  dataUnavailable: "കമ്മ്യൂണിറ്റി വിവരങ്ങൾ ലോഡ് ചെയ്യാനായില്ല. പിന്നീട് വീണ്ടും ശ്രമിക്കുക.",
  saveError: "മാറ്റം സേവ് ചെയ്യാനായില്ല.",
  deleteError: "രേഖ നീക്കം ചെയ്യാനായില്ല.",
  adminHint: "കുടുംബ, കമ്മ്യൂണിറ്റി വിവരങ്ങൾ Firebase-ൽ നിന്ന് സുരക്ഷിതമായി ലോഡ് ചെയ്യുന്നു. സജീവ അഡ്മിന് മാത്രമേ മാറ്റങ്ങൾ വരുത്താൻ കഴിയൂ.",
  loginError: "ഇമെയിലോ പാസ്‌വേഡോ തെറ്റാണ്.",
  familyUid: "Firebase Auth UID",
  familyUidHelp: "ബന്ധിപ്പിച്ച Firebase Auth UID മാറ്റാനാകില്ല.",
  linkedEmail: "അക്കൗണ്ട് ഇമെയിൽ",
  familyInitialPassword: "ആദ്യ പാസ്‌വേഡ്",
  familyInitialPasswordHelp: "കുറഞ്ഞത് 8 അക്ഷരങ്ങൾ. ലോഗിൻ സൃഷ്ടിക്കാൻ മാത്രം ഉപയോഗിക്കും; കുടുംബ രേഖയിൽ സേവ് ചെയ്യില്ല.",
  familyEmailInvalid: "സാധുവായ കുടുംബ ഇമെയിൽ വിലാസം നൽകുക.",
  familyPasswordTooShort: "ആദ്യ പാസ്‌വേഡിൽ കുറഞ്ഞത് 8 അക്ഷരങ്ങൾ വേണം.",
  familyEmailAlreadyInUse: "ഈ ഇമെയിലിന് Firebase ലോഗിൻ നിലവിലുണ്ട്. നിലവിലുള്ള കുടുംബ രേഖ ഉപയോഗിക്കുക അല്ലെങ്കിൽ മറ്റൊരു ഇമെയിൽ നൽകുക.",
  familyLoginCreateFailed: "കുടുംബ ലോഗിൻ സൃഷ്ടിക്കാനായില്ല. ഇമെയിൽ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.",
  familyLoginCleanupFailed: "കുടുംബ രേഖ സേവ് ചെയ്തില്ല; പുതിയ ലോഗിൻ നീക്കം ചെയ്യാനും കഴിഞ്ഞില്ല. Firebase Authentication-ൽ നിന്ന് അത് സ്വമേധയാ നീക്കം ചെയ്യുക.",
  familyDeleteConfirm: "\"{family}\" കുടുംബത്തെ (പ്രധാന അംഗം: {primary}) പേയ്‌മെന്റുകൾ, അഡ്മിൻ കുറിപ്പുകൾ, ഡയറക്ടറി വിവരങ്ങൾ എന്നിവയുൾപ്പെടെ നീക്കം ചെയ്യട്ടേ? ലോഗിൻ Firebase Authentication-ൽ തുടരും.",
  familyDeleteError: "കുടുംബം പൂർണ്ണമായി നീക്കം ചെയ്യാനായില്ല. ബന്ധപ്പെട്ട രേഖകൾ നീക്കുന്നതുവരെ കുടുംബ രേഖ നിലനിർത്തും; ചില അനുബന്ധ രേഖകൾ ഇതിനകം നീങ്ങിയിരിക്കാം. പ്രശ്നം പരിഹരിച്ച് വീണ്ടും ശ്രമിക്കുക.",
  familyDeleteRefreshFailed: "കുടുംബം നീക്കം ചെയ്തു, പക്ഷേ അഡ്മിൻ പേജ് പുതുക്കാനായില്ല. പേജ് വീണ്ടും ലോഡ് ചെയ്യുക.",
  familyDeletedReminder: "കുടുംബം നീക്കം ചെയ്തു. ഇമെയിൽ: {email}. ഈ ലോഗിൻ Firebase Authentication-ൽ നിന്ന് സ്വമേധയാ നീക്കം ചെയ്യുക.",
  familyEmailNotRecorded: "ഇമെയിൽ രേഖപ്പെടുത്തിയിട്ടില്ല",
  familyResetButton: "പാസ്‌വേഡ് റീസെറ്റ് ഇമെയിൽ അയയ്ക്കുക",
  familyResetEmailMissing: "പാസ്‌വേഡ് റീസെറ്റിനായി ഈ കുടുംബത്തിന്റെ ഇമെയിൽ വിലാസം സേവ് ചെയ്തിട്ടില്ല.",
  familyResetSent: "കുടുംബത്തിന് പാസ്‌വേഡ് റീസെറ്റ് ഇമെയിൽ അയച്ചു.",
  familyResetFailed: "കുടുംബത്തിന്റെ പാസ്‌വേഡ് റീസെറ്റ് ഇമെയിൽ അയയ്ക്കാനായില്ല. സേവ് ചെയ്ത ഇമെയിൽ വിലാസം പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.",
  familySavedRefreshFailed: "കുടുംബം സേവ് ചെയ്തു, പക്ഷേ കുടുംബ പട്ടിക പുതുക്കാനായില്ല. പേജ് വീണ്ടും ലോഡ് ചെയ്യുക.",
  familyProvisioningSignOutFailed: "കുടുംബം സേവ് ചെയ്തു, പക്ഷേ ഈ ബ്രൗസറിൽ നിന്ന് സെക്കൻഡറി അക്കൗണ്ട് സൈൻ ഔട്ട് ചെയ്യാനായില്ല.",
  membersFormat: "അംഗങ്ങൾ, ഓരോ വരിയിലും: പേര്, വയസ്സ്, തൊഴിൽ, ഫോൺ",
  houseNumber: "വീട്ടു നമ്പർ",
  wardNumber: "വാർഡ് നമ്പർ",
  relation: "പ്രധാന അംഗവുമായുള്ള ബന്ധം",
  qualification: "വിദ്യാഭ്യാസ യോഗ്യത",
  fieldOfWork: "തൊഴിൽ മേഖല",
  bloodGroup: "രക്തഗ്രൂപ്പ്",
  age: "വയസ്സ്",
  primaryLabel: "പ്രധാന അംഗം",
  memberLabel: "അംഗം",
  addMember: "+ അംഗത്തെ ചേർക്കുക",
  removeMember: "അംഗത്തെ നീക്കം ചെയ്യുക",
  memberNameRequired: "വിവരങ്ങൾ നൽകിയ ഓരോ അംഗത്തിനും പേര് ചേർക്കുക.",
  selectRelation: "ബന്ധം തിരഞ്ഞെടുക്കുക",
  selectBloodGroup: "രക്തഗ്രൂപ്പ് തിരഞ്ഞെടുക്കുക",
  relationSelf: "സ്വയം/പ്രധാന അംഗം",
  relationSpouse: "ഭാര്യ/ഭർത്താവ്",
  relationSon: "മകൻ",
  relationDaughter: "മകൾ",
  relationFather: "അച്ഛൻ",
  relationMother: "അമ്മ",
  relationBrother: "സഹോദരൻ",
  relationSister: "സഹോദരി",
  relationOther: "മറ്റുള്ളവർ",
  bloodAPlus: "A+",
  bloodAMinus: "A-",
  bloodBPlus: "B+",
  bloodBMinus: "B-",
  bloodABPlus: "AB+",
  bloodABMinus: "AB-",
  bloodOPlus: "O+",
  bloodOMinus: "O-",
  bloodUnknown: "അറിയില്ല"
});

function t(key) {
  return dict[lang]?.[key] || dict.en[key] || key;
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function notify(message) {
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "alert");
  toast.textContent = message;
  document.body.append(toast);
  setTimeout(() => toast.remove(), 3500);
}

function showError(error, message) {
  console.error(message, error);
  notify(message);
}

function openLogin() {
  document.getElementById("loginModal").classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

async function login() {
  if (!authApi) return notify(t("authUnavailable"));
  const email = document.getElementById("identity").value.trim();
  const password = document.getElementById("pass").value;
  if (!email || !password) return notify(t("loginError"));
  try {
    await signInWithEmailAndPassword(authApi, email, password);
    closeModal("loginModal");
    document.getElementById("pass").value = "";
  } catch (error) {
    showError(error, t("loginError"));
  }
}

async function resetPassword() {
  if (!authApi) return notify(t("authUnavailable"));
  const email = document.getElementById("identity").value.trim();
  if (!email) return notify(t("emailRequired"));
  try {
    await sendPasswordResetEmail(authApi, email);
    notify(t("resetSent"));
  } catch (error) {
    showError(error, t("resetError"));
  }
}

async function logout() {
  if (!authApi) return notify(t("authUnavailable"));
  try {
    await signOut(authApi);
    showView("home");
  } catch (error) {
    showError(error, t("signOutError"));
  }
}

function people(family) {
  const storedMembers = family?.people;
  if (Array.isArray(storedMembers)) return storedMembers.map(normalizeMember);

  const serializedMembers = String(storedMembers || "").trim();
  if (!serializedMembers) return [];
  if (serializedMembers.startsWith("[")) {
    const parsedMembers = JSON.parse(serializedMembers);
    if (!Array.isArray(parsedMembers)) throw new Error("Family member details must be a list.");
    return parsedMembers.map(normalizeMember);
  }

  return serializedMembers
    .split("\n")
    .filter(line => line.trim())
    .map(line => {
      const [name, age = "", occupation = "", phone = ""] = line.split(",").map(part => part.trim());
      return normalizeMember({ name, age, occupation, phone });
    });
}

function normalizeMember(member = {}) {
  const occupation = member.occupation || member.job || "";
  return {
    name: member.name || "",
    age: member.age || "",
    relation: member.relation || "",
    qualification: member.qualification || "",
    occupation,
    job: occupation,
    bloodGroup: member.bloodGroup || "",
    phone: member.phone || ""
  };
}

function mapHouse(recordHouse) {
  if (recordHouse && typeof recordHouse === "object" && !Array.isArray(recordHouse)) {
    return {
      address: recordHouse.address || "",
      houseNumber: recordHouse.houseNumber || "",
      wardNumber: recordHouse.wardNumber || ""
    };
  }
  return { address: recordHouse || "", houseNumber: "", wardNumber: "" };
}

function mapFamily(snapshot) {
  const record = snapshot.data();
  const house = mapHouse(record.house);
  return {
    id: snapshot.id,
    familyId: record.familyId || snapshot.id,
    family: record.family || "",
    name: record.name || "",
    username: record.username || "",
    email: record.email || "",
    house: house.address,
    houseNumber: house.houseNumber,
    wardNumber: house.wardNumber,
    phone: record.phone || "",
    people: record.people || "",
    count: Number(record.count) || people(record).length,
    familyServices: Array.isArray(record.familyServices) ? record.familyServices : []
  };
}

function mapService(snapshot) {
  const record = snapshot.data();
  return {
    id: snapshot.id,
    name: record.name || "",
    job: record.profession || "",
    phone: record.phone || "",
    detail: "",
    icon: "🧰"
  };
}

function mapAnnouncement(snapshot) {
  return { id: snapshot.id, ...snapshot.data() };
}

function setEmptyData() {
  data.members = [];
  data.services = [];
  data.payments = [];
  data.paymentNotes = [];
  data.paymentSettings = null;
  data.admin3 = null;
  data.adminLog = [];
  data.emergencyNumbers = [];
  data.updates = [];
}

function indiaDateParts() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  return Object.fromEntries(parts.map(part => [part.type, part.value]));
}

function indiaMonth() {
  const parts = indiaDateParts();
  return `${parts.year}-${parts.month}`;
}

async function loadAnnouncements() {
  const snapshots = await getDocs(query(collection(firestore, "announcements")));
  data.updates = snapshots.docs
    .map(mapAnnouncement)
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

async function loadEmergencyNumbers() {
  const snapshots = await getDocs(collection(firestore, "emergencyNumbers"));
  data.emergencyNumbers = snapshots.docs
    .map(snapshot => ({ id: snapshot.id, ...snapshot.data() }))
    .sort((left, right) => String(left.nameEn || "").localeCompare(String(right.nameEn || "")));
}

async function loadFamilyPayments(families) {
  const paymentGroups = await Promise.all(families.map(async family => {
    const snapshots = await getDocs(collection(firestore, "families", family.id, "payments"));
    return snapshots.docs.map(payment => ({
      id: family.id,
      month: payment.id,
      status: payment.data().status
    }));
  }));
  data.payments = paymentGroups.flat();
}

async function loadAdminPaymentNotes(families) {
  const noteGroups = await Promise.all(families.map(async family => {
    const snapshots = await getDocs(collection(firestore, "families", family.id, "paymentNotes"));
    return snapshots.docs.map(note => ({
      id: family.id,
      month: note.id,
      note: note.data().note || ""
    }));
  }));
  data.paymentNotes = noteGroups.flat();
}

async function loadAdminLog() {
  const snapshots = await getDocs(query(
    collection(firestore, "adminLog"),
    orderBy("createdAt", "desc"),
    limit(50)
  ));
  data.adminLog = snapshots.docs.map(entry => ({
    id: entry.id,
    ...entry.data()
  }));
}

function isPermissionDenied(error) {
  return error?.code === "permission-denied"
    || error?.code?.endsWith("/permission-denied");
}

async function refreshForAuth(authUser, version) {
  setEmptyData();
  await Promise.all([loadAnnouncements(), loadEmergencyNumbers()]);
  if (version !== authStateVersion) return;
  if (!authUser) {
    user = null;
    renderAll();
    return;
  }

  const [adminRecord, familyRecord] = await Promise.all([
    getDoc(doc(firestore, "admins", authUser.uid)),
    getDoc(doc(firestore, "families", authUser.uid))
  ]);
  const isMainAdmin = adminRecord.exists()
    && adminRecord.data().active === true
    && adminRecord.data().role === "main";
  let thirdAdminSlot = null;
  let isThirdAdmin = false;
  try {
    const slotSnapshot = await getDoc(doc(firestore, "adminSlots", "third"));
    if (slotSnapshot.exists()) {
      thirdAdminSlot = slotSnapshot.data();
      isThirdAdmin = thirdAdminSlot.uid === authUser.uid;
    }
  } catch (error) {
    if (isMainAdmin || !isPermissionDenied(error)) throw error;
  }
  const isAdmin = isMainAdmin || isThirdAdmin;
  const hasFamily = familyRecord.exists();
  let families = [];

  if (isAdmin) {
    const familySnapshots = await getDocs(collection(firestore, "families"));
    families = familySnapshots.docs.map(mapFamily);
  } else if (hasFamily) {
    families = [mapFamily(familyRecord)];
  }

  if (isAdmin || hasFamily) {
    const [services, settings] = await Promise.all([
      getDocs(collection(firestore, "services")),
      getDoc(doc(firestore, "paymentSettings", "current"))
    ]);
    data.services = services.docs.map(mapService);
    data.paymentSettings = settings.exists() ? settings.data() : null;
    await loadFamilyPayments(families);
    if (isAdmin) await loadAdminPaymentNotes(families);
  }
  if (isMainAdmin) await loadAdminLog();

  if (version !== authStateVersion) return;
  data.members = families;
  data.admin3 = isMainAdmin || isThirdAdmin ? thirdAdminSlot : null;
  const roleRecord = isMainAdmin
    ? adminRecord.data()
    : isThirdAdmin
      ? thirdAdminSlot
      : familyRecord.data();
  user = {
    id: authUser.uid,
    email: authUser.email || "",
    name: (isThirdAdmin ? thirdAdminSlot.name : "") ||
      roleRecord?.username || roleRecord?.displayName || authUser.displayName || authUser.email || "",
    admin: isAdmin,
    adminRole: isMainAdmin ? "main" : isThirdAdmin ? "third" : "",
    familyLinked: hasFamily
  };
  renderAll();
}

function stopThirdAdminMonitor() {
  if (!thirdAdminUnsubscribe) return;
  thirdAdminUnsubscribe();
  thirdAdminUnsubscribe = null;
}

function revokeThirdAdmin(message = t("admin3Revoked")) {
  if (user?.adminRole !== "third") return;
  stopThirdAdminMonitor();
  setEmptyData();
  user = null;
  renderAll();
  notify(message);
  signOut(authApi).catch(error => showError(error, t("signOutError")));
}

function monitorThirdAdminSlot(authUser) {
  stopThirdAdminMonitor();
  if (user?.adminRole !== "third" || user.id !== authUser.uid) return;
  thirdAdminUnsubscribe = onSnapshot(
    doc(firestore, "adminSlots", "third"),
    snapshot => {
      if (!snapshot.exists() || snapshot.data().uid !== authUser.uid) {
        revokeThirdAdmin();
        return;
      }
      const currentName = snapshot.data().name;
      if (user?.name !== currentName) {
        user.name = currentName;
        data.admin3 = snapshot.data();
        renderAuth();
      }
    },
    error => {
      console.error("Could not verify the Admin 3 slot.", error);
      revokeThirdAdmin(t("admin3MonitorFailed"));
    }
  );
}

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(element => element.textContent = t(element.dataset.i18n));
  document.getElementById("serviceSearch").placeholder = t("search");
  document.getElementById("serviceFilter").options[0].text = lang === "ml" ? "എല്ലാ സേവനങ്ങളും" : "All services";
  renderAll();
}

function showView(id) {
  if (id === "admin" && !user?.admin) {
    notify(t("onlyAdmin"));
    return;
  }
  if (["family", "payments"].includes(id) && !user?.familyLinked) {
    if (!user) openLogin();
    else notify(t("familyUnlinked"));
    return;
  }
  if (id === "services" && !(user?.admin || user?.familyLinked)) {
    if (!user) openLogin();
    else notify(t("familyUnlinked"));
    return;
  }
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("show", view.id === id));
  document.querySelectorAll(".nav button").forEach(button => button.classList.toggle("active", button.dataset.view === id));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderAuth() {
  const isFamily = Boolean(user?.familyLinked);
  const isAdmin = Boolean(user?.admin);
  document.getElementById("loginBtn").classList.toggle("hide", Boolean(user));
  document.getElementById("logoutBtn").classList.toggle("hide", !user);
  document.getElementById("who").textContent = user?.name || "";
  document.getElementById("adminNav").classList.toggle("hide", !isAdmin);

  for (const [key, allowed] of [["family", isFamily], ["payment", isFamily], ["service", isFamily || isAdmin]]) {
    document.getElementById(`${key}Gate`).classList.toggle("hide", allowed);
    document.getElementById(`${key}Content`).classList.toggle("hide", !allowed);
    const gate = document.getElementById(`${key}Gate`);
    if (user && !allowed) {
      gate.querySelector("h2").textContent = t("familyUnlinked");
      gate.querySelector("p").textContent = t("familyUnlinked");
      gate.querySelector("button")?.classList.add("hide");
    } else {
      gate.querySelector("h2").textContent = t("signInRequired");
      gate.querySelector("p").textContent = key === "family" ? t("signInFamily") : key === "payment" ? t("signInPayment") : t("signInServices");
      gate.querySelector("button")?.classList.remove("hide");
    }
  }

  document.getElementById("admin").classList.toggle("hide", !isAdmin);
  if (isFamily) {
    renderFamily();
    renderPayments();
  }
  if (isFamily || isAdmin) renderServices();
  if (isAdmin) renderAdmin();
}

function renderFamily() {
  const family = data.members.find(record => record.id === user?.id);
  const relationLabels = {
    Self: "relationSelf",
    Spouse: "relationSpouse",
    Son: "relationSon",
    Daughter: "relationDaughter",
    Father: "relationFather",
    Mother: "relationMother",
    Brother: "relationBrother",
    Sister: "relationSister",
    Other: "relationOther"
  };
  const bloodLabels = {
    "A+": "bloodAPlus",
    "A-": "bloodAMinus",
    "B+": "bloodBPlus",
    "B-": "bloodBMinus",
    "AB+": "bloodABPlus",
    "AB-": "bloodABMinus",
    "O+": "bloodOPlus",
    "O-": "bloodOMinus",
    Unknown: "bloodUnknown"
  };
  document.getElementById("familyContent").innerHTML = family
    ? `<div class="panel"><div class="sectionhead"><h2>${safe(family.family)}</h2><span class="tag">${safe(family.familyId)}</span></div><div class="tablewrap"><table class="table"><tbody><tr><th>${t("primaryMember")}</th><td>${safe(family.name)}</td></tr><tr><th>${t("house")}</th><td>${safe(family.house || "—")}</td></tr><tr><th>${t("houseNumber")}</th><td>${safe(family.houseNumber || "—")}</td></tr><tr><th>${t("wardNumber")}</th><td>${safe(family.wardNumber || "—")}</td></tr><tr><th>${t("membersCount")}</th><td>${family.count}</td></tr><tr><th>${t("phone")}</th><td>${safe(family.phone || "—")}</td></tr></tbody></table></div><div class="tablewrap"><table class="table"><thead><tr><th>${t("name")}</th><th>${t("age")}</th><th>${t("relation")}</th><th>${t("qualification")}</th><th>${t("fieldOfWork")}</th><th>${t("bloodGroup")}</th><th>${t("phone")}</th></tr></thead><tbody>${people(family).map(person => `<tr><td>${safe(person.name || "—")}</td><td>${safe(person.age || "—")}</td><td>${safe(relationLabels[person.relation] ? t(relationLabels[person.relation]) : "—")}</td><td>${safe(person.qualification || "—")}</td><td>${safe(person.occupation || "—")}</td><td>${safe(bloodLabels[person.bloodGroup] ? t(bloodLabels[person.bloodGroup]) : "—")}</td><td>${safe(person.phone || "—")}</td></tr>`).join("")}</tbody></table></div><p class="small muted">${t("ownFamilyOnly")}</p></div>`
    : `<div class="panel">${safe(t("familyUnlinked"))}</div>`;
}

function renderServices() {
  const queryText = document.getElementById("serviceSearch").value.toLowerCase();
  const filter = document.getElementById("serviceFilter").value;
  const list = data.services.filter(service =>
    `${service.name} ${service.job}`.toLowerCase().includes(queryText) &&
    (!filter || service.job === filter)
  );
  document.getElementById("serviceCards").innerHTML = list.map(service =>
    `<div class="tile service"><div class="serviceIcon">${safe(service.icon)}</div><div><h3>${safe(service.job)}</h3><p><b>${safe(service.name)}</b></p>${service.phone ? `<a href="tel:${safe(service.phone)}">${safe(service.phone)} · ${t("call")}</a>` : `<span class="muted">${t("noPhone")}</span>`}</div></div>`
  ).join("") || `<div class="empty">${t("noServices")}</div>`;
}

function renderEmergencyNumbers() {
  document.getElementById("emergencyNumberAddBtn").classList.toggle("hide", !user?.admin);
  const cards = data.emergencyNumbers.map(number => {
    const name = lang === "ml" && number.nameMl ? number.nameMl : number.nameEn;
    const tel = String(number.phone).replace(/[^\d+]/g, "");
    return `<article class="tile emergency-number-card">
      <h2>${safe(name)}</h2>
      ${lang === "ml" && number.nameMl ? `<p class="emergency-name-en">${safe(number.nameEn)}</p>` : ""}
      <p class="emergency-phone">${safe(number.phone)}</p>
      <a class="btn primary emergency-call" href="tel:${safe(tel)}">${t("emergencyNumberCall")}</a>
      ${user?.admin ? `<div class="emergency-admin-actions">
        <button class="btn soft" type="button" onclick="emergencyNumberForm('${safe(number.id)}')">${t("edit")}</button>
        <button class="btn danger" type="button" onclick="del('emergencyNumbers','${safe(number.id)}')">${t("delete")}</button>
      </div>` : ""}
    </article>`;
  });
  document.getElementById("emergencyNumberCards").innerHTML =
    cards.join("") || `<div class="empty">${t("emergencyNumberEmpty")}</div>`;
}

function renderPayments() {
  const monthInput = document.getElementById("month");
  const month = monthInput.value || indiaMonth();
  monthInput.value = month;
  const payment = data.payments.find(record => record.id === user?.id && record.month === month);
  const status = payment?.status === "Paid" ? "Paid" : "Pending";
  const today = indiaDateParts();
  const currentMonth = `${today.year}-${today.month}`;
  const earlierPending = data.payments.filter(record =>
    record.id === user?.id && record.status === "Pending" && record.month < currentMonth
  ).sort((a, b) => a.month.localeCompare(b.month));
  const overdue = status === "Pending" && (
    (month < currentMonth && payment?.status === "Pending") ||
    (month === currentMonth && Number(today.day) > 20) ||
    earlierPending.some(record => record.month < month)
  );
  const settings = data.paymentSettings;
  const qrCard = settings?.qrImage
    ? `<div class="panel payment-qr-card"><img class="payment-qr" src="${safe(settings.qrImage)}" alt="${safe(t("qrPreviewAlt"))}"></div>`
    : `<div class="panel payment-qr-card"><p class="muted">${t("qrMissing")}</p></div>`;
  const paymentStatus = `<div class="panel payment-status-card"><span class="payment-status-month">${safe(month)}</span><strong class="payment-status-value ${status === "Paid" ? "paid" : "pending"}">${t(status === "Paid" ? "paid" : "pending")}</strong>${overdue ? `<span class="tag overdue">${t("overdue")}</span>` : ""}${payment ? "" : `<span class="payment-no-record">${t("noRecord")}</span>`}</div>`;
  const phoneDigits = String(settings?.whatsappNumber || "").replace(/\D/g, "");
  const houseNumber = data.members.find(family => family.id === user?.id)?.houseNumber || "";
  const whatsappText = `${t("paymentInstruction")} ${t("houseNumber")}: ${houseNumber || "—"}`;
  const whatsapp = phoneDigits
    ? `<a class="btn primary" href="https://wa.me/${safe(phoneDigits)}?text=${encodeURIComponent(whatsappText)}" target="_blank" rel="noopener noreferrer">${t("sendScreenshot")}</a>`
    : "";
  const paymentDetails = settings
    ? `<div class="panel payment-details"><h2>${t("paymentDetails")}</h2><div class="payment-values"><p><b>${t("amount")}:</b> ₹${safe(Number(settings.amount).toLocaleString("en-IN"))}</p><p><b>${t("upiId")}:</b> ${safe(settings.upiId)}</p><p><b>${t("mobileNumber")}:</b> <a href="tel:${safe(settings.mobileNumber)}">${safe(settings.mobileNumber)}</a></p>${whatsapp}</div><p class="payment-instructions">${t("paymentInstruction")}</p></div>`
    : `<div class="panel payment-details"><h2>${t("paymentDetails")}</h2><p>${t("noPaymentSettings")}</p></div>`;
  const paymentTop = `<div class="payment-top">${qrCard}${paymentStatus}</div>`;
  const earlierPendingMarkup = earlierPending.length
    ? `<div class="notice"><b>${t("overdueMonths")}</b>${earlierPending.map(record => `<p>${safe(record.month)} · <span class="tag overdue">${t("overdue")}</span></p>`).join("")}</div>`
    : "";
  document.getElementById("paymentResult").innerHTML =
    `${paymentTop}${paymentDetails}${earlierPendingMarkup}`;
}

function updateMarkup(update) {
  return `<div class="notice"><b>${safe(update.title)}</b><p>${safe(update.date || "")} · ${safe(update.body || "")}</p></div>`;
}

function renderUpdates() {
  document.getElementById("homeUpdates").innerHTML = data.updates.slice(0, 2).map(updateMarkup).join("") || t("noUpdates");
  document.getElementById("allUpdates").innerHTML = data.updates.map(updateMarkup).join("") || t("noUpdates");
}

function table(rows, headers) {
  return `<div class="tablewrap"><table class="table"><thead><tr>${headers.map(header => `<th>${header}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function paymentSettingsMarkup() {
  const settings = data.paymentSettings || {};
  const preview = settings.qrImage
    ? `<img class="payment-qr" id="paymentQrPreview" src="${safe(settings.qrImage)}" alt="${safe(t("qrPreviewAlt"))}">`
    : `<img class="payment-qr hide" id="paymentQrPreview" alt="${safe(t("qrPreviewAlt"))}">`;
  pendingPaymentQrData = "";
  return `<div class="panel payment-settings-form">
    <label for="paymentWhatsapp">${t("whatsappNumber")}</label><input class="field" id="paymentWhatsapp" type="tel" value="${safe(settings.whatsappNumber || "")}">
    <label for="paymentMobile">${t("mobileNumber")}</label><input class="field" id="paymentMobile" type="tel" value="${safe(settings.mobileNumber || "")}">
    <label for="paymentUpi">${t("upiId")}</label><input class="field" id="paymentUpi" value="${safe(settings.upiId || "")}">
    <label for="paymentAmount">${t("amount")}</label><input class="field" id="paymentAmount" type="number" min="0.01" step="0.01" value="${safe(settings.amount ?? "")}">
    <label for="paymentQrFile">${t("qrImage")}</label><input class="field" id="paymentQrFile" type="file" accept="image/png,image/jpeg" onchange="previewPaymentQr(this)">
    <div id="paymentQrPreviewBox" class="payment-qr-preview">${preview}</div>
    <button class="btn primary" type="button" onclick="savePaymentSettings()">${t("savePaymentSettings")}</button>
  </div>`;
}

function restoreSavedQrPreview() {
  const preview = document.getElementById("paymentQrPreview");
  const savedQr = data.paymentSettings?.qrImage;
  if (!preview) return;
  if (savedQr) {
    preview.src = savedQr;
    preview.classList.remove("hide");
  } else {
    preview.removeAttribute("src");
    preview.classList.add("hide");
  }
}

async function previewPaymentQr(input) {
  const file = input.files?.[0];
  if (!file) return;
  pendingPaymentQrData = "";
  if (!["image/png", "image/jpeg"].includes(file.type)) {
    input.value = "";
    restoreSavedQrPreview();
    notify(t("invalidQr"));
    return;
  }
  notify(t("processingQr"));
  let image;
  try {
    image = await createImageBitmap(file);
    let width = image.width;
    let height = image.height;
    const initialScale = Math.min(1, 1600 / Math.max(width, height));
    width = Math.max(1, Math.round(width * initialScale));
    height = Math.max(1, Math.round(height * initialScale));
    const mime = file.type;
    let dataUrl = "";

    for (let attempt = 0; attempt < 15; attempt++) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { alpha: mime === "image/png" });
      if (!context) throw new Error("The browser could not prepare the QR image.");
      context.drawImage(image, 0, 0, width, height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, 0.92));
      if (!blob) throw new Error("The browser could not resize the QR image.");
      dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error("The QR image could not be read."));
        reader.readAsDataURL(blob);
      });
      if (typeof dataUrl === "string" && dataUrl.length < 190000) break;
      const nextWidth = Math.floor(width * 0.9);
      const nextHeight = Math.floor(height * 0.9);
      if (Math.max(nextWidth, nextHeight) < 480) {
        dataUrl = "";
        break;
      }
      width = nextWidth;
      height = nextHeight;
    }
    if (!dataUrl || typeof dataUrl !== "string" || dataUrl.length >= 190000) {
      input.value = "";
      restoreSavedQrPreview();
      notify(t("qrTooLarge"));
      return;
    }
    pendingPaymentQrData = dataUrl;
    const preview = document.getElementById("paymentQrPreview");
    preview.src = dataUrl;
    preview.alt = t("qrPreviewAlt");
    preview.classList.remove("hide");
    notify(t("qrReady"));
  } catch (error) {
    input.value = "";
    pendingPaymentQrData = "";
    restoreSavedQrPreview();
    showError(error, t("invalidQr"));
  } finally {
    image?.close();
  }
}

async function savePaymentSettings() {
  if (!requireAdmin()) return;
  const whatsappNumber = document.getElementById("paymentWhatsapp").value.trim();
  const mobileNumber = document.getElementById("paymentMobile").value.trim();
  const upiId = document.getElementById("paymentUpi").value.trim();
  const amount = Number(document.getElementById("paymentAmount").value);
  const whatsappDigits = whatsappNumber.replace(/\D/g, "");
  const mobileDigits = mobileNumber.replace(/\D/g, "");
  const qrImage = pendingPaymentQrData || data.paymentSettings?.qrImage || "";
  if (whatsappDigits.length < 8 || whatsappDigits.length > 15 ||
      mobileDigits.length < 7 || mobileDigits.length > 15 ||
      !upiId || !Number.isFinite(amount) || amount <= 0 || !qrImage) {
    notify(qrImage ? t("invalidPaymentSettings") : t("invalidQr"));
    return;
  }
  if (!window.confirm(t("confirmPaymentSettings"))) return;
  try {
    await setDoc(doc(firestore, "paymentSettings", "current"), {
      whatsappNumber,
      mobileNumber,
      upiId,
      amount,
      qrImage
    });
    pendingPaymentQrData = "";
    await refreshForAuth(authApi.currentUser, authStateVersion);
    notify(t("paymentSettingsSaved"));
  } catch (error) {
    showError(error, t("saveError"));
  }
}

function renderAdmin() {
  if (!user?.admin) return;
  const admin3Management = document.getElementById("admin3Management");
  admin3Management.classList.toggle("hide", user.adminRole !== "main");
  if (user.adminRole === "main") renderAdmin3Management();
  document.getElementById("adminPaymentSettings").innerHTML = paymentSettingsMarkup();
  document.getElementById("adminMembers").innerHTML = table(data.members.map(family =>
    `<tr><td>${safe(family.family)} (${safe(family.familyId)})</td><td>${safe(family.name)}</td><td>${safe(family.username)} / ${safe(family.email)}<br><span class="small muted">${safe(family.id)}</span></td><td><button class="btn soft" onclick="memberForm('${safe(family.id)}')">${t("edit")}</button> <button class="btn soft" onclick="sendFamilyReset('${safe(family.id)}')">${t("familyResetButton")}</button> <button class="btn danger" onclick="del('members','${safe(family.id)}')">${t("delete")}</button></td></tr>`
  ).join(""), [t("family"), t("primaryMember"), t("usernameEmail"), ""]);

  renderAdminPayments();

  document.getElementById("adminServices").innerHTML = table(data.services.map(service =>
    `<tr><td>${safe(service.name)}</td><td>${safe(service.job)}</td><td>${safe(service.phone)}</td><td><button class="btn soft" onclick="serviceForm('${safe(service.id)}')">${t("edit")}</button> <button class="btn danger" onclick="del('services','${safe(service.id)}')">${t("delete")}</button></td></tr>`
  ).join(""), [t("name"), t("job"), t("contact"), ""]);

  document.getElementById("adminUpdates").innerHTML = data.updates.map(update =>
    `<div class="notice"><b>${safe(update.title)}</b><p>${safe(update.date || "")} · ${safe(update.body || "")}</p><button class="btn soft" onclick="updateForm('${safe(update.id)}')">${t("edit")}</button> <button class="btn danger" onclick="del('updates','${safe(update.id)}')">${t("delete")}</button></div>`
  ).join("");
}

function admin3Display(record) {
  return record ? `${record.name} (${record.email}) · ${record.uid}` : t("admin3None");
}

function renderAdmin3Management() {
  if (user?.adminRole !== "main") return;
  const slot = data.admin3;
  const manager = document.getElementById("admin3Manager");
  manager.innerHTML =
    `<div class="admin3-form">
      ${slot ? `<p><b>${t("admin3Name")}:</b> ${safe(admin3Display(slot))}</p>` : `<p>${t("admin3None")}</p>`}
      <label for="admin3Name">${t("admin3Name")}</label>
      <input class="field" id="admin3Name" value="${safe(slot?.name || "")}" maxlength="100">
      <label for="admin3Email">${t("admin3Email")}</label>
      <input class="field" id="admin3Email" type="email" autocomplete="off" placeholder="${safe(t("admin3EmailPlaceholder"))}">
      <label for="mainAdminPassword">${t("mainAdminPassword")}</label>
      <input class="field" id="mainAdminPassword" type="password" autocomplete="current-password">
      <div class="admin3-actions">
        ${slot
          ? `<button class="btn soft" type="button" onclick="changeAdmin3('update-name')">${t("updateAdmin3Name")}</button>
             <button class="btn soft" type="button" onclick="changeAdmin3('replace')">${t("replaceAdmin3Login")}</button>
             <button class="btn danger" type="button" onclick="changeAdmin3('remove')">${t("removeAdmin3")}</button>
             <button class="btn primary" type="button" onclick="sendAdmin3Reset()">${t("sendAdmin3Reset")}</button>`
          : `<button class="btn primary" type="button" onclick="changeAdmin3('add')">${t("addAdmin3")}</button>`}
      </div>
    </div>`;

  const actionLabels = {
    add: "admin3ActionAdd",
    replace: "admin3ActionReplace",
    "update-name": "admin3ActionUpdateName",
    remove: "admin3ActionRemove"
  };
  const rows = data.adminLog.map(entry => {
    const timestamp = entry.createdAt?.toDate
      ? entry.createdAt.toDate().toLocaleString(lang === "ml" ? "ml-IN" : "en-IN")
      : "";
    return `<tr><td>${safe(timestamp)}</td><td>${safe(entry.who)}</td><td>${t(actionLabels[entry.action] || entry.action)}</td><td>${safe(admin3Display(entry.oldAdmin3))}</td><td>${safe(admin3Display(entry.newAdmin3))}</td></tr>`;
  });
  document.getElementById("admin3Log").innerHTML = rows.length
    ? table(rows.join(""), [t("admin3LogWhen"), t("admin3LogWho"), t("admin3LogAction"), t("admin3LogOld"), t("admin3LogNew")])
    : `<p class="muted">${t("noAdminChanges")}</p>`;
}

function renderAdminPayments() {
  if (!user?.admin) return;
  const monthInput = document.getElementById("adminMonth");
  const month = monthInput?.value || document.getElementById("month").value || indiaMonth();
  document.getElementById("adminPayments").innerHTML =
    `<input class="field" type="month" id="adminMonth" value="${safe(month)}" onchange="renderAdminPayments()">` +
    table(data.members.map(family => {
      const payment = data.payments.find(record => record.id === family.id && record.month === month);
      const isPaid = payment?.status === "Paid";
      const note = data.paymentNotes.find(record => record.id === family.id && record.month === month)?.note || "";
      const removeButton = payment
        ? ` <button class="btn danger" onclick="del('payments','${safe(family.id)}|${safe(month)}')">${t("delete")}</button>`
        : "";
      return `<tr><td>${safe(family.family)}</td><td><span class="tag ${isPaid ? "" : "due"}">${t(isPaid ? "paid" : "pending")}</span></td><td><button class="btn soft" onclick="togglePayment('${safe(family.id)}')">${t(isPaid ? "pending" : "paid")}</button>${removeButton}</td><td><input class="field payment-note-input" id="paymentNote-${safe(family.id)}" value="${safe(note)}" maxlength="160" aria-label="${safe(t("adminNote"))}"><button class="btn soft" onclick="savePaymentNote('${safe(family.id)}')">${t("saveNote")}</button></td></tr>`;
    }).join(""), [t("family"), t("status"), "", t("adminNote")]);
}

async function savePaymentNote(familyUid) {
  if (!requireAdmin()) return;
  const month = document.getElementById("adminMonth").value;
  const note = document.getElementById(`paymentNote-${familyUid}`).value.trim();
  if (!/^\d{4}-\d{2}$/.test(month) || note.length > 160) {
    notify(t("saveError"));
    return;
  }
  if (!window.confirm(t("confirmPaymentNote"))) return;
  try {
    await setDoc(doc(firestore, "families", familyUid, "paymentNotes", month), {
      month,
      note
    });
    await refreshForAuth(authApi.currentUser, authStateVersion);
    notify(t("noteSaved"));
  } catch (error) {
    showError(error, t("saveError"));
  }
}

function requireAdmin() {
  if (user?.admin) return true;
  notify(t("onlyAdmin"));
  return false;
}

function requireMainAdmin() {
  if (user?.adminRole === "main") return true;
  notify(t("admin3AdminOnly"));
  return false;
}

function getProvisioningAuth() {
  if (!secondaryAuth) {
    secondaryAuth = getAuth(initializeApp(firebaseConfig, "ecra-admin3-provisioning"));
  }
  return secondaryAuth;
}

function generateTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const random = new Uint8Array(40);
  crypto.getRandomValues(random);
  return Array.from(random, value => alphabet[value % alphabet.length]).join("");
}

function generateAdminLogId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const random = new Uint8Array(16);
  crypto.getRandomValues(random);
  return Array.from(random, value => value.toString(16).padStart(2, "0")).join("");
}

async function reauthenticateMainAdmin(password) {
  const currentUser = authApi.currentUser;
  if (!currentUser?.email || !password) throw new Error(t("admin3PasswordRequired"));
  const credential = EmailAuthProvider.credential(currentUser.email, password);
  await reauthenticateWithCredential(currentUser, credential);
  await currentUser.getIdToken(true);
}

async function commitAdmin3Change(action, nextAdmin3) {
  const currentUser = authApi.currentUser;
  if (!currentUser || user?.adminRole !== "main") {
    throw new Error("A signed-in main admin is required.");
  }
  const oldAdmin3 = data.admin3
    ? { uid: data.admin3.uid, name: data.admin3.name, email: data.admin3.email }
    : null;
  const newAdmin3 = nextAdmin3
    ? { uid: nextAdmin3.uid, name: nextAdmin3.name, email: nextAdmin3.email }
    : null;
  const logId = generateAdminLogId();
  const slotRef = doc(firestore, "adminSlots", "third");
  const controlRef = doc(firestore, "adminSlotControl", "third");
  const logRef = doc(firestore, "adminLog", logId);
  const batch = writeBatch(firestore);

  if (newAdmin3) batch.set(slotRef, newAdmin3);
  else batch.delete(slotRef);
  batch.set(controlRef, { logId });
  batch.set(logRef, {
    who: currentUser.uid,
    action,
    oldAdmin3,
    newAdmin3,
    createdAt: serverTimestamp()
  });
  await batch.commit();
}

function confirmationForAdmin3(action) {
  const keys = {
    add: "admin3ConfirmAdd",
    "update-name": "admin3ConfirmName",
    replace: "admin3ConfirmReplace",
    remove: "admin3ConfirmRemove"
  };
  return t(keys[action]);
}

async function changeAdmin3(action) {
  if (!requireMainAdmin()) return;
  const name = document.getElementById("admin3Name")?.value.trim() || "";
  const email = document.getElementById("admin3Email")?.value.trim() || "";
  const passwordInput = document.getElementById("mainAdminPassword");
  const password = passwordInput?.value || "";
  const currentSlot = data.admin3;
  let newSlot = null;
  let resetEmail = "";

  if (action === "add") {
    if (currentSlot) return notify(t("admin3AlreadyAssigned"));
    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return notify(t("admin3FieldsRequired"));
    }
    newSlot = { name, email };
    resetEmail = email;
  } else if (action === "update-name") {
    if (!currentSlot) return notify(t("admin3NotAssigned"));
    if (!name || name === currentSlot.name) return notify(t("admin3FieldsRequired"));
    newSlot = { uid: currentSlot.uid, name, email: currentSlot.email };
  } else if (action === "replace") {
    if (!currentSlot) return notify(t("admin3NotAssigned"));
    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return notify(t("admin3FieldsRequired"));
    }
    if (email.toLowerCase() === currentSlot.email.toLowerCase()) {
      return notify(t("admin3EmailMustDiffer"));
    }
    newSlot = { name, email };
    resetEmail = email;
  } else if (action !== "remove") {
    return notify(t("admin3SaveFailed"));
  } else if (!currentSlot) {
    return notify(t("admin3NotAssigned"));
  }

  if (!password) return notify(t("admin3PasswordRequired"));
  if (!window.confirm(confirmationForAdmin3(action))) {
    if (passwordInput) passwordInput.value = "";
    return;
  }

  let provisioningAuth = null;
  let createdAuthUser = null;
  let committed = false;
  let operationError = null;
  let cleanupError = null;
  let secondarySignOutError = null;
  try {
    await reauthenticateMainAdmin(password);
    if (action === "add" || action === "replace") {
      provisioningAuth = getProvisioningAuth();
      if (provisioningAuth.currentUser) await signOut(provisioningAuth);
      const credential = await createUserWithEmailAndPassword(
        provisioningAuth,
        resetEmail,
        generateTemporaryPassword()
      );
      createdAuthUser = credential.user;
      newSlot.uid = createdAuthUser.uid;
    }
    await commitAdmin3Change(action, newSlot);
    committed = true;
  } catch (error) {
    operationError = error;
  }

  if (createdAuthUser && !committed) {
    try {
      await deleteUser(createdAuthUser);
    } catch (error) {
      cleanupError = error;
      console.error("Could not remove the unassigned Admin 3 login.", error);
    }
  }
  if (provisioningAuth?.currentUser) {
    try {
      await signOut(provisioningAuth);
    } catch (error) {
      secondarySignOutError = error;
      console.error("Could not sign out of the secondary Firebase app.", error);
    }
  }
  if (passwordInput) passwordInput.value = "";

  if (operationError) {
    console.error("Admin 3 change failed.", operationError);
    const messages = [
      t(cleanupError ? "admin3CleanupFailed" : "admin3SaveFailed"),
      secondarySignOutError ? t("admin3SecondarySignOutFailed") : ""
    ].filter(Boolean);
    notify(messages.join(" "));
    return;
  }
  if (!committed) return;

  let resetEmailError = null;
  if (resetEmail) {
    try {
      await sendPasswordResetEmail(authApi, resetEmail);
    } catch (error) {
      resetEmailError = error;
      console.error("Admin 3 was assigned, but the password reset email failed.", error);
    }
  }

  let refreshError = null;
  try {
    await refreshForAuth(authApi.currentUser, authStateVersion);
  } catch (error) {
    refreshError = error;
    console.error("Admin 3 changed, but the admin view could not be refreshed.", error);
  }

  const messages = [
    t("admin3Saved"),
    resetEmailError ? t("admin3ResetFailed") : "",
    refreshError ? t("admin3RefreshFailed") : "",
    secondarySignOutError ? t("admin3SecondarySignOutFailed") : ""
  ].filter(Boolean);
  notify(messages.join(" "));
}

async function sendAdmin3Reset() {
  if (!requireMainAdmin()) return;
  if (!data.admin3?.email) return notify(t("admin3NotAssigned"));
  try {
    await sendPasswordResetEmail(authApi, data.admin3.email);
    notify(t("admin3ResetSent"));
  } catch (error) {
    showError(error, t("resetError"));
  }
}

async function sendFamilyReset(familyUid) {
  if (!requireAdmin()) return;
  const family = data.members.find(record => record.id === String(familyUid));
  if (!family) return notify(t("familyUnlinked"));
  const email = typeof family.email === "string" ? family.email.trim() : "";
  if (!email) return notify(t("familyResetEmailMissing"));
  try {
    await sendPasswordResetEmail(authApi, email);
    notify(t("familyResetSent"));
  } catch (error) {
    showError(error, t("familyResetFailed"));
  }
}

function formField(label, id, value = "", type = "text", readOnly = false) {
  return `<label for="${id}">${safe(label)}</label><input id="${id}" type="${type}" value="${safe(value)}" ${readOnly ? "readonly" : ""}>`;
}

function memberForm(id = "") {
  if (!requireAdmin()) return;
  const family = data.members.find(record => record.id === id) || {};
  editTarget = { type: "members", id: family.id || "" };
  document.getElementById("editTitle").textContent = t("family");
  const uidField = family.id
    ? formField(t("familyUid"), "f_uid", family.id, "text", true) +
      `<p class="small muted">${t("familyUidHelp")}</p>`
    : "";
  const accountFields = family.id
    ? formField(t("linkedEmail"), "f_email", family.email || "", "email", true)
    : `<label for="f_email">${t("linkedEmail")}</label>
       <input id="f_email" type="email" required autocomplete="email">` +
      `<label for="f_password">${t("familyInitialPassword")}</label>
       <input id="f_password" type="password" minlength="8" required autocomplete="new-password">
       <p class="small muted">${t("familyInitialPasswordHelp")}</p>`;
  const memberList = people(family);
  if (!memberList.length) memberList.push({ name: family.name || "", relation: "Self" });
  else if (memberList[0].name === family.name && !memberList[0].relation) memberList[0].relation = "Self";
  nextMemberRowId = 0;
  document.getElementById("editFields").innerHTML =
    uidField +
    formField(t("familyId"), "f_id", family.familyId || `E00${data.members.length + 1}`) +
    formField(t("family"), "f_family", family.family || "") +
    formField(t("primaryMember"), "f_name", family.name || "") +
    formField(t("house"), "f_house", family.house || "") +
    formField(t("houseNumber"), "f_houseNumber", family.houseNumber || "") +
    formField(t("wardNumber"), "f_wardNumber", family.wardNumber || "") +
    `<div id="memberEditor"></div><button class="btn soft" type="button" data-i18n="addMember" onclick="addMemberRow()">${t("addMember")}</button>` +
    formField(t("phone"), "f_phone", family.phone || "") +
    formField(t("usernameLabel"), "f_user", family.username || "") +
    accountFields;
  memberList.forEach((member, index) => addMemberRow(member, index === 0));
  document.getElementById("f_name").addEventListener("input", event => {
    const primaryName = document.querySelector('[data-primary-member="true"] [data-member-field="name"]');
    if (primaryName) primaryName.value = event.target.value;
  });
  document.getElementById("editModal").classList.add("open");
}

let nextMemberRowId = 0;
const relationOptions = [
  ["Self", "relationSelf"], ["Spouse", "relationSpouse"], ["Son", "relationSon"],
  ["Daughter", "relationDaughter"], ["Father", "relationFather"], ["Mother", "relationMother"],
  ["Brother", "relationBrother"], ["Sister", "relationSister"], ["Other", "relationOther"]
];
const bloodOptions = [
  ["A+", "bloodAPlus"], ["A-", "bloodAMinus"], ["B+", "bloodBPlus"],
  ["B-", "bloodBMinus"], ["AB+", "bloodABPlus"], ["AB-", "bloodABMinus"],
  ["O+", "bloodOPlus"], ["O-", "bloodOMinus"], ["Unknown", "bloodUnknown"]
];

function memberSelect(field, labelKey, options, value) {
  const choices = options.map(([optionValue, labelKey]) =>
    `<option value="${safe(optionValue)}" data-i18n="${labelKey}" ${value === optionValue ? "selected" : ""}>${t(labelKey)}</option>`
  ).join("");
  return `<label data-i18n="${labelKey}">${t(labelKey)}</label><select data-member-field="${field}"><option value="" data-i18n="${field === "relation" ? "selectRelation" : "selectBloodGroup"}">${t(field === "relation" ? "selectRelation" : "selectBloodGroup")}</option>${choices}</select>`;
}

function addMemberRow(member = {}, primary = false) {
  const rowId = nextMemberRowId++;
  const row = document.createElement("div");
  row.className = "panel member-entry";
  row.dataset.rowId = String(rowId);
  row.dataset.primaryMember = primary ? "true" : "false";
  const labelKey = primary ? "primaryLabel" : "memberLabel";
  row.innerHTML =
    `<div class="sectionhead"><h3 data-i18n="${labelKey}">${t(labelKey)}</h3>${primary ? "" : `<button class="btn danger" type="button" onclick="removeMemberRow(${rowId})">${t("removeMember")}</button>`}</div>` +
    `<label data-i18n="name">${t("name")}</label><input data-member-field="name" value="${safe(member.name || "")}" ${primary ? "required" : ""}>` +
    memberSelect("relation", "relation", relationOptions, member.relation) +
    `<label data-i18n="qualification">${t("qualification")}</label><input data-member-field="qualification" value="${safe(member.qualification || "")}">` +
    `<label data-i18n="fieldOfWork">${t("fieldOfWork")}</label><input data-member-field="occupation" value="${safe(member.occupation || member.job || "")}">` +
    memberSelect("bloodGroup", "bloodGroup", bloodOptions, member.bloodGroup) +
    `<label data-i18n="phone">${t("phone")}</label><input data-member-field="phone" type="tel" value="${safe(member.phone || "")}">` +
    `<label data-i18n="age">${t("age")}</label><input data-member-field="age" value="${safe(member.age || "")}">`;
  row.querySelector('[data-member-field="name"]').addEventListener("input", event => {
    if (primary) document.getElementById("f_name").value = event.target.value;
  });
  document.getElementById("memberEditor").append(row);
}

function removeMemberRow(rowId) {
  const row = document.querySelector(`.member-entry[data-row-id="${rowId}"]`);
  if (row && row.dataset.primaryMember !== "true") row.remove();
}

function serviceForm(id = "") {
  if (!requireAdmin()) return;
  const service = data.services.find(record => record.id === String(id)) || {};
  editTarget = { type: "services", id: service.id || "" };
  document.getElementById("editTitle").textContent = t("services");
  document.getElementById("editFields").innerHTML =
    formField(t("name"), "s_name", service.name || "") +
    formField(t("job"), "s_job", service.job || "") +
    formField(t("contact"), "s_phone", service.phone || "");
  document.getElementById("editModal").classList.add("open");
}

function emergencyNumberForm(id = "") {
  if (!requireAdmin()) return;
  const number = data.emergencyNumbers.find(record => record.id === String(id)) || {};
  editTarget = { type: "emergencyNumbers", id: number.id || "" };
  document.getElementById("editTitle").textContent = t("emergencyNumbers");
  document.getElementById("editFields").innerHTML =
    formField(t("emergencyNumberNameEn"), "e_nameEn", number.nameEn || "") +
    formField(t("emergencyNumberNameMl"), "e_nameMl", number.nameMl || "") +
    `<label for="e_phone">${t("emergencyNumberPhone")}</label>
     <input id="e_phone" type="tel" inputmode="tel" minlength="3" maxlength="25" value="${safe(number.phone || "")}" required>`;
  document.getElementById("editModal").classList.add("open");
}

function updateForm(id = "") {
  if (!requireAdmin()) return;
  const update = data.updates.find(record => record.id === String(id)) || {};
  editTarget = { type: "updates", id: update.id || "" };
  document.getElementById("editTitle").textContent = t("addNotice");
  document.getElementById("editFields").innerHTML =
    formField(t("title"), "u_title", update.title || "") +
    formField(t("date"), "u_date", update.date || new Date().toLocaleDateString("en-GB")) +
    formField(t("body"), "u_body", update.body || "");
  document.getElementById("editModal").classList.add("open");
}

function getFormValues(ids) {
  return Object.fromEntries(ids.map(id => [id, document.getElementById(id).value.trim()]));
}

async function saveEdit() {
  if (!requireAdmin() || !editTarget) return;
  const fields = editTarget.type === "members"
    ? [
        ...(editTarget.id ? ["f_uid"] : []),
        "f_id", "f_family", "f_name", "f_house", "f_houseNumber",
        "f_wardNumber", "f_phone", "f_user", "f_email",
        ...(!editTarget.id ? ["f_password"] : [])
      ]
    : editTarget.type === "services"
      ? ["s_name", "s_job", "s_phone"]
      : editTarget.type === "emergencyNumbers"
        ? ["e_nameEn", "e_nameMl", "e_phone"]
      : ["u_title", "u_date", "u_body"];
  const values = getFormValues(fields);
  if (editTarget.type === "emergencyNumbers") {
    if (!values.e_nameEn) return notify(t("emergencyNumberInvalidName"));
    if (!/^[+0-9() .-]{3,25}$/.test(values.e_phone) || !/[0-9]/.test(values.e_phone)) {
      return notify(t("emergencyNumberInvalidPhone"));
    }
    values.nameEn = values.e_nameEn;
    values.nameMl = values.e_nameMl;
    values.phone = values.e_phone;
  }
  if (editTarget.type === "members" && !editTarget.id) {
    const passwordInput = document.getElementById("f_password");
    values.f_password = passwordInput.value;
    passwordInput.value = "";
  }
  if (editTarget.type === "members") {
    if (!values.f_name) return notify(t("memberNameRequired"));
    if (!editTarget.id && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.f_email)) {
      return notify(t("familyEmailInvalid"));
    }
    if (!editTarget.id && values.f_password.length < 8) {
      return notify(t("familyPasswordTooShort"));
    }
    const memberRows = [...document.querySelectorAll(".member-entry")].map(row => {
      const member = {};
      row.querySelectorAll("[data-member-field]").forEach(input => {
        member[input.dataset.memberField] = input.value.trim();
      });
      return member;
    });
    const incompleteMember = memberRows.find(member =>
      !member.name && Object.entries(member).some(([key, value]) => key !== "name" && value)
    );
    if (incompleteMember) return notify(t("memberNameRequired"));
    values.f_members = JSON.stringify(memberRows.filter(member => member.name));
  }
  try {
    await window.ecraFirebase.save(editTarget, values);
    closeModal("editModal");
    if (editTarget.type === "emergencyNumbers") notify(t("emergencyNumberSaved"));
  } catch (error) {
    if (error?.familyCleanupFailed) {
      showError(error, t("familyLoginCleanupFailed"));
    } else if (
      error?.code === "auth/email-already-in-use" ||
      error?.code === "auth/email-already-exists"
    ) {
      showError(error, t("familyEmailAlreadyInUse"));
    } else if (editTarget.type === "members" && !editTarget.id && error?.familyLoginCreateFailed) {
      showError(error, t("familyLoginCreateFailed"));
    } else {
      showError(error, t("saveError"));
    }
  }
}

async function togglePayment(familyUid) {
  if (!requireAdmin()) return;
  const month = document.getElementById("adminMonth").value;
  const payment = data.payments.find(record => record.id === familyUid && record.month === month);
  try {
    await window.ecraFirebase.setPayment(familyUid, month, payment?.status === "Paid" ? "Pending" : "Paid");
  } catch (error) {
    showError(error, t("saveError"));
  }
}

function confirmDelete(key) {
  if (armedDelete === key) {
    armedDelete = "";
    return true;
  }
  armedDelete = key;
  notify(lang === "ml" ? "നീക്കാൻ വീണ്ടും അമർത്തുക" : "Tap Delete again to confirm");
  setTimeout(() => { armedDelete = ""; }, 3500);
  return false;
}

async function del(type, id) {
  if (!requireAdmin()) return;
  let family = null;
  let emergencyNumber = null;
  if (type === "members") {
    family = data.members.find(record => record.id === String(id));
    if (!family) return showError(new Error("Family record was not found."), t("deleteError"));
    const confirmation = t("familyDeleteConfirm")
      .replace("{family}", () => family.family || family.name || t("family"))
      .replace("{primary}", () => family.name || t("family"));
    if (!window.confirm(confirmation)) return;
  } else if (type === "emergencyNumbers") {
    emergencyNumber = data.emergencyNumbers.find(record => record.id === String(id));
    if (!emergencyNumber) return showError(new Error("Emergency number was not found."), t("deleteError"));
    const confirmation = t("emergencyNumberDeleteConfirm")
      .replace("{name}", () => emergencyNumber.nameEn);
    if (!window.confirm(confirmation)) return;
  } else if (!confirmDelete(`${type}:${id}`)) {
    return;
  }
  try {
    const result = await window.ecraFirebase.remove(type, String(id));
    if (type === "members") {
      const email = typeof family.email === "string" && family.email.trim()
        ? family.email.trim()
        : t("familyEmailNotRecorded");
      const message = t("familyDeletedReminder").replace("{email}", () => email);
      window.alert(message + (result?.refreshFailed ? ` ${t("familyDeleteRefreshFailed")}` : ""));
    }
    if (type === "emergencyNumbers") notify(t("emergencyNumberDeleted"));
  } catch (error) {
    showError(error, type === "members" ? t("familyDeleteError") : t("deleteError"));
  }
}

function renderAll() {
  renderAuth();
  renderUpdates();
  renderEmergencyNumbers();
  document.getElementById("familyCount").textContent = user?.admin ? data.members.length : "—";
  document.getElementById("serviceCount").textContent = user?.admin || user?.familyLinked ? data.services.length : "—";
  document.getElementById("eventCount").textContent = data.updates.length;
}

function removeLegacyCredentials() {
  try {
    const stored = localStorage.getItem("ecraData2");
    if (!stored) return;
    const legacy = JSON.parse(stored);
    let changed = false;
    for (const family of legacy.members || []) {
      if (Object.prototype.hasOwnProperty.call(family, "password")) {
        delete family.password;
        changed = true;
      }
    }
    if (Object.prototype.hasOwnProperty.call(legacy, "code")) {
      delete legacy.code;
      changed = true;
    }
    if (changed) localStorage.setItem("ecraData2", JSON.stringify(legacy));
  } catch (error) {
    console.error("Could not remove legacy credentials from browser storage.", error);
  }
}

function showMonthStatus() {
  if (user?.familyLinked) renderPayments();
  if (user?.admin) renderAdminPayments();
}

document.querySelectorAll(".nav button[data-view]").forEach(button =>
  button.addEventListener("click", () => showView(button.dataset.view))
);
document.getElementById("lang").addEventListener("change", event => {
  lang = event.target.value;
  applyLang();
});
document.getElementById("month").value = indiaMonth();
document.getElementById("month").addEventListener("change", showMonthStatus);
removeLegacyCredentials();

Object.assign(window, {
  openLogin,
  closeModal,
  login,
  resetPassword,
  logout,
  showView,
  renderServices,
  renderPayments,
  renderAdmin,
  renderAdminPayments,
  changeAdmin3,
  sendAdmin3Reset,
  sendFamilyReset,
  previewPaymentQr,
  savePaymentSettings,
  savePaymentNote,
  memberForm,
  addMemberRow,
  removeMemberRow,
  serviceForm,
  emergencyNumberForm,
  updateForm,
  saveEdit,
  togglePayment,
  del
});

try {
  const app = initializeApp(firebaseConfig);
  authApi = getAuth(app);
  firestore = getFirestore(app);
  window.ecraFirebase = {
    save: saveRecord,
    remove: removeRecord,
    setPayment
  };
  onAuthStateChanged(authApi, async authUser => {
    stopThirdAdminMonitor();
    const version = ++authStateVersion;
    try {
      await refreshForAuth(authUser, version);
      if (authUser && version === authStateVersion) monitorThirdAdminSlot(authUser);
    } catch (error) {
      if (version !== authStateVersion) return;
      setEmptyData();
      user = authUser ? {
        id: authUser.uid,
        email: authUser.email || "",
        name: authUser.displayName || authUser.email || "",
        admin: false,
        familyLinked: false
      } : null;
      renderAll();
      showError(error, t("dataUnavailable"));
    }
  });
} catch (error) {
  setEmptyData();
  renderAll();
  showError(error, t("authUnavailable"));
}

function readMemberForm(values, uid) {
  const members = people({ people: values.f_members });
  const familyServices = [];
  const directoryEntries = [];
  members.forEach((member, index) => {
    if (!member.occupation) return;
    const serviceId = `member_${uid}_${index}`;
    familyServices.push(serviceId);
    directoryEntries.push({
      id: serviceId,
      data: {
        name: member.name,
        profession: member.occupation,
        phone: member.phone
      }
    });
  });
  return {
    family: values.f_family,
    familyId: values.f_id,
    name: values.f_name,
    house: {
      address: values.f_house,
      houseNumber: values.f_houseNumber || "",
      wardNumber: values.f_wardNumber || ""
    },
    people: JSON.stringify(members),
    count: members.length,
    phone: values.f_phone,
    username: values.f_user,
    email: values.f_email,
    familyServices,
    directoryEntries
  };
}

async function writeFamilyRecord(target, values, uid) {
  const family = data.members.find(record => record.id === target.id);
  const familyValues = { ...values };
  delete familyValues.f_password;
  const record = readMemberForm(familyValues, uid);
  const batch = writeBatch(firestore);
  const previousServices = family?.familyServices || [];
  const currentServiceIds = new Set(record.directoryEntries.map(entry => entry.id));
  const obsoleteServices = previousServices.filter(serviceId => !currentServiceIds.has(serviceId));
  if (obsoleteServices.length + record.directoryEntries.length + 1 > 500) {
    throw new Error("This family has too many directory entries for one safe update.");
  }
  obsoleteServices.forEach(serviceId => batch.delete(doc(firestore, "services", serviceId)));
  record.directoryEntries.forEach(entry => {
    batch.set(doc(firestore, "services", entry.id), entry.data);
  });
  delete record.directoryEntries;
  batch.set(doc(firestore, "families", uid), record);
  await batch.commit();
}

async function createFamilyLoginAndSave(target, values) {
  let provisioningAuth = null;
  let createdUser = null;
  let operationError = null;
  let cleanupError = null;
  let signOutError = null;
  try {
    provisioningAuth = getProvisioningAuth();
    if (provisioningAuth.currentUser) await signOut(provisioningAuth);
    const credential = await createUserWithEmailAndPassword(
      provisioningAuth,
      values.f_email,
      values.f_password
    );
    createdUser = credential.user;
    await writeFamilyRecord(target, values, createdUser.uid);
  } catch (error) {
    operationError = error;
  }

  if (operationError && createdUser) {
    try {
      await deleteUser(createdUser);
    } catch (error) {
      cleanupError = error;
      console.error("Could not remove the unlinked family login.", error);
    }
  }
  if (provisioningAuth?.currentUser) {
    try {
      await signOut(provisioningAuth);
    } catch (error) {
      signOutError = error;
      console.error("Could not sign out of the family provisioning app.", error);
    }
  }

  if (operationError) {
    if (cleanupError) {
      const error = new Error("The family record was not saved and the new login could not be removed.");
      error.familyCleanupFailed = true;
      error.cause = operationError;
      throw error;
    }
    if (!createdUser &&
        operationError?.code !== "auth/email-already-in-use" &&
        operationError?.code !== "auth/email-already-exists") {
      const error = new Error("Could not create the family login.");
      error.familyLoginCreateFailed = true;
      error.cause = operationError;
      throw error;
    }
    throw operationError;
  }
  return { signOutFailed: Boolean(signOutError) };
}

async function saveRecord(target, values) {
  if (!user?.admin) throw new Error("Administrator access is required.");
  if (target.type === "members") {
    if (target.id) {
      await writeFamilyRecord(target, values, target.id);
    } else {
      const { signOutFailed } = await createFamilyLoginAndSave(target, values);
      const warnings = [];
      try {
        await refreshForAuth(authApi.currentUser, authStateVersion);
      } catch (error) {
        console.error("Family was saved, but the family list could not be refreshed.", error);
        warnings.push(t("familySavedRefreshFailed"));
      }
      if (signOutFailed) warnings.push(t("familyProvisioningSignOutFailed"));
      if (warnings.length) notify(warnings.join(" "));
      return;
    }
  } else if (target.type === "services") {
    const reference = target.id
      ? doc(firestore, "services", target.id)
      : doc(collection(firestore, "services"));
    await setDoc(reference, {
      name: values.s_name,
      profession: values.s_job,
      phone: values.s_phone
    });
  } else if (target.type === "emergencyNumbers") {
    const nameEn = String(values.nameEn || "").trim();
    const nameMl = String(values.nameMl || "").trim();
    const phone = String(values.phone || "").trim();
    if (!nameEn || !/^[+0-9() .-]{3,25}$/.test(phone) || !/[0-9]/.test(phone)) {
      throw new Error("Emergency number fields are invalid.");
    }
    const number = { nameEn, phone };
    if (nameMl) number.nameMl = nameMl;
    const reference = target.id
      ? doc(firestore, "emergencyNumbers", target.id)
      : doc(collection(firestore, "emergencyNumbers"));
    await setDoc(reference, number);
  } else if (target.type === "updates") {
    const reference = target.id
      ? doc(firestore, "announcements", target.id)
      : doc(collection(firestore, "announcements"));
    await setDoc(reference, {
      title: values.u_title,
      date: values.u_date,
      body: values.u_body,
      createdAt: serverTimestamp()
    }, { merge: true });
  } else {
    throw new Error("Unsupported record type.");
  }
  await refreshForAuth(authApi.currentUser, authStateVersion);
}

async function setPayment(familyUid, month, status) {
  if (!user?.admin) throw new Error("Administrator access is required.");
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Select a valid payment month.");
  await setDoc(doc(firestore, "families", familyUid, "payments", month), {
    month,
    status
  });
  await refreshForAuth(authApi.currentUser, authStateVersion);
}

async function deleteReferencesInBatches(references) {
  for (let offset = 0; offset < references.length; offset += 500) {
    const batch = writeBatch(firestore);
    references.slice(offset, offset + 500).forEach(reference => batch.delete(reference));
    await batch.commit();
  }
}

async function removeRecord(type, id) {
  if (!user?.admin) throw new Error("Administrator access is required.");
  if (type === "members") {
    const family = data.members.find(record => record.id === id);
    if (!family) throw new Error("Family record was not found.");
    const [payments, notes] = await Promise.all([
      getDocs(collection(firestore, "families", id, "payments")),
      getDocs(collection(firestore, "families", id, "paymentNotes"))
    ]);
    const serviceIds = [...new Set(family.familyServices || [])];
    const references = [
      ...payments.docs.map(payment => payment.ref),
      ...notes.docs.map(note => note.ref),
      ...serviceIds.map(serviceId => doc(firestore, "services", serviceId))
    ];
    await deleteReferencesInBatches(references);
    await deleteDoc(doc(firestore, "families", id));

    try {
      await refreshForAuth(authApi.currentUser, authStateVersion);
      return { refreshFailed: false };
    } catch (error) {
      console.error("Family was deleted, but the admin view could not be refreshed.", error);
      return { refreshFailed: true };
    }
  } else if (type === "services") {
    await deleteDoc(doc(firestore, "services", id));
  } else if (type === "updates") {
    await deleteDoc(doc(firestore, "announcements", id));
  } else if (type === "emergencyNumbers") {
    await deleteDoc(doc(firestore, "emergencyNumbers", id));
  } else if (type === "payments") {
    const [familyUid, month] = id.split("|");
    if (!familyUid || !/^\d{4}-\d{2}$/.test(month || "")) throw new Error("Payment reference is invalid.");
    await deleteDoc(doc(firestore, "families", familyUid, "payments", month));
  } else {
    throw new Error("Unsupported record type.");
  }
  await refreshForAuth(authApi.currentUser, authStateVersion);
}

applyLang();
