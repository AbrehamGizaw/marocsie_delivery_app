export type Language = 'en' | 'am' | 'om'

export const LANGUAGES: { code: Language; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English',    nativeLabel: 'English'      },
  { code: 'am', label: 'Amharic',    nativeLabel: 'አማርኛ'         },
  { code: 'om', label: 'Afan Oromo', nativeLabel: 'Afaan Oromoo' },
]

export type TranslationKey =
  // Language
  | 'language' | 'selectLanguage' | 'english' | 'amharic' | 'afanOromo'
  // Login
  | 'signInToContinue' | 'phoneLabel' | 'phonePlaceholder' | 'password'
  | 'passwordPlaceholder' | 'signInBtn' | 'loginHint'
  | 'loginFailed' | 'loginFailedMsg' | 'fillCredentials'
  // Navigation tabs
  | 'store' | 'orders' | 'profile' | 'deliveries' | 'customers'
  | 'deliverToCustomers' | 'blockDelivery' | 'customerDetail' | 'back'
  | 'unsupportedRole'
  // Profile common
  | 'editProfile' | 'updateNamePhone' | 'changePassword' | 'updateAccountPassword'
  | 'logout' | 'confirmLogout' | 'areYouSure' | 'cancel'
  | 'deliveryStaff'
  // Profile modals
  | 'firstName' | 'firstNamePh' | 'lastName' | 'lastNamePh'
  | 'phoneNumber' | 'phoneNumberPh' | 'saveChanges'
  | 'currentPassword' | 'currentPasswordPh'
  | 'newPassword' | 'newPasswordPh'
  | 'confirmNewPassword' | 'confirmNewPasswordPh'
  | 'updatePasswordBtn'
  // Alerts
  | 'done' | 'error' | 'required' | 'mismatch' | 'tooShort'
  | 'permissionNeeded' | 'permissionMsg'
  | 'profilePicUpdated' | 'couldNotUploadPhoto'
  | 'passwordChangedSuccess' | 'profileUpdatedSuccess'
  | 'firstNameRequired' | 'passwordsMismatch' | 'passwordTooShort'
  | 'fillPasswordFields' | 'fillCredentialsAlert'
  | 'saving'

type Translations = Record<Language, Record<TranslationKey, string>>

const translations: Translations = {
  en: {
    language: 'Language',
    selectLanguage: 'Select Language',
    english: 'English',
    amharic: 'Amharic',
    afanOromo: 'Afan Oromo',

    signInToContinue: 'Sign in to continue',
    phoneLabel: 'Phone / FAN No / TIN No',
    phonePlaceholder: 'e.g. +251912345678 or FANNO-001',
    password: 'Password',
    passwordPlaceholder: 'Password',
    signInBtn: 'Sign In',
    loginHint: 'Use your phone number, FAN no (individuals),\nor TIN no (organizations) to login.',
    loginFailed: 'Login Failed',
    loginFailedMsg: 'Login failed. Check your credentials.',
    fillCredentials: 'Please enter your phone/TIN number and password.',

    store: 'Store',
    orders: 'Orders',
    profile: 'Profile',
    deliveries: 'Deliveries',
    customers: 'Customers',
    deliverToCustomers: 'Deliver to Customers',
    blockDelivery: 'Block Delivery',
    customerDetail: 'Customer Detail',
    back: 'Back',
    unsupportedRole: 'Unsupported role. Please contact admin.',

    editProfile: 'Edit Profile',
    updateNamePhone: 'Update your name and phone number',
    changePassword: 'Change Password',
    updateAccountPassword: 'Update your account password',
    logout: 'Logout',
    confirmLogout: 'Logout',
    areYouSure: 'Are you sure?',
    cancel: 'Cancel',
    deliveryStaff: 'DELIVERY STAFF',

    firstName: 'First Name',
    firstNamePh: 'First name',
    lastName: 'Last Name',
    lastNamePh: 'Last name',
    phoneNumber: 'Phone Number',
    phoneNumberPh: '+251912345678 (leave blank to keep)',
    saveChanges: 'Save Changes',
    currentPassword: 'Current Password',
    currentPasswordPh: 'Enter current password',
    newPassword: 'New Password',
    newPasswordPh: 'Min 8 characters',
    confirmNewPassword: 'Confirm New',
    confirmNewPasswordPh: 'Repeat new password',
    updatePasswordBtn: 'Update Password',

    done: 'Done',
    error: 'Error',
    required: 'Required',
    mismatch: 'Mismatch',
    tooShort: 'Too short',
    permissionNeeded: 'Permission needed',
    permissionMsg: 'Allow access to your photo library to change your profile picture.',
    profilePicUpdated: 'Profile picture updated.',
    couldNotUploadPhoto: 'Could not upload photo.',
    passwordChangedSuccess: 'Password changed successfully.',
    profileUpdatedSuccess: 'Profile updated successfully.',
    firstNameRequired: 'First name cannot be empty.',
    passwordsMismatch: 'New passwords do not match.',
    passwordTooShort: 'Password must be at least 8 characters.',
    fillPasswordFields: 'Fill in all password fields.',
    fillCredentialsAlert: 'Please fill in all password fields.',
    saving: 'Saving…',
  },

  am: {
    language: 'ቋንቋ',
    selectLanguage: 'ቋንቋ ይምረጡ',
    english: 'እንግሊዝኛ',
    amharic: 'አማርኛ',
    afanOromo: 'አፋን ኦሮሞ',

    signInToContinue: 'ለመቀጠል ይግቡ',
    phoneLabel: 'ስልክ / FAN ቁጥር / TIN ቁጥር',
    phonePlaceholder: 'ለምሳሌ +251912345678 ወይም FANNO-001',
    password: 'የይለፍ ቃል',
    passwordPlaceholder: 'የይለፍ ቃል',
    signInBtn: 'ግባ',
    loginHint: 'ስልክ ቁጥርዎን፣ FAN ቁጥር (ግለሰቦች)፣\nወይም TIN ቁጥር (ድርጅቶች) ይጠቀሙ።',
    loginFailed: 'መግቢያ አልተሳካም',
    loginFailedMsg: 'መግቢያ አልተሳካም። መረጃዎን ያረጋግጡ።',
    fillCredentials: 'ስልክ/TIN ቁጥርዎን እና የይለፍ ቃልዎን ያስገቡ።',

    store: 'መደብር',
    orders: 'ትዕዛዞች',
    profile: 'መገለጫ',
    deliveries: 'ማደርሻዎች',
    customers: 'ደንበኞች',
    deliverToCustomers: 'ለደንበኞች አድርስ',
    blockDelivery: 'ብሎክ ማድረስ',
    customerDetail: 'የደንበኛ ዝርዝር',
    back: 'ተመለስ',
    unsupportedRole: 'ያልተደገፈ ሚና። አስተዳዳሪውን ያነጋግሩ።',

    editProfile: 'መገለጫ አርትዕ',
    updateNamePhone: 'ስምዎን እና ስልክ ቁጥርዎን ያዘምኑ',
    changePassword: 'የይለፍ ቃል ቀይር',
    updateAccountPassword: 'የመለያ የይለፍ ቃልዎን ያዘምኑ',
    logout: 'ውጣ',
    confirmLogout: 'ውጣ',
    areYouSure: 'እርግጠኛ ነዎት?',
    cancel: 'ሰርዝ',
    deliveryStaff: 'የማድረሻ ሰራተኛ',

    firstName: 'የመጀመሪያ ስም',
    firstNamePh: 'የመጀመሪያ ስም',
    lastName: 'የአባት ስም',
    lastNamePh: 'የአባት ስም',
    phoneNumber: 'ስልክ ቁጥር',
    phoneNumberPh: '+251912345678 (ባዶ ይተው ለማቆየት)',
    saveChanges: 'ለውጦችን አስቀምጥ',
    currentPassword: 'አሁን ያለ የይለፍ ቃል',
    currentPasswordPh: 'አሁን ያለውን የይለፍ ቃል ያስገቡ',
    newPassword: 'አዲስ የይለፍ ቃል',
    newPasswordPh: 'ቢያንስ 8 ቁምፊዎች',
    confirmNewPassword: 'አዲሱን ያረጋግጡ',
    confirmNewPasswordPh: 'አዲሱን የይለፍ ቃል ይድገሙ',
    updatePasswordBtn: 'የይለፍ ቃሉን ያዘምኑ',

    done: 'ተጠናቋል',
    error: 'ስህተት',
    required: 'ያስፈልጋል',
    mismatch: 'አይዛመዱም',
    tooShort: 'በጣም አጭር',
    permissionNeeded: 'ፈቃድ ያስፈልጋል',
    permissionMsg: 'የፕሮፋይል ፎቶዎን ለመቀየር የፎቶ ቤተ-መዘክርዎን ይፍቀዱ።',
    profilePicUpdated: 'የፕሮፋይል ፎቶ ተዘምኗል።',
    couldNotUploadPhoto: 'ፎቶ መስቀል አልተቻለም።',
    passwordChangedSuccess: 'የይለፍ ቃል በተሳካ ሁኔታ ተቀይሯል።',
    profileUpdatedSuccess: 'መገለጫ በተሳካ ሁኔታ ተዘምኗል።',
    firstNameRequired: 'የመጀመሪያ ስም ባዶ ሊሆን አይችልም።',
    passwordsMismatch: 'አዲሶቹ የይለፍ ቃሎች አይዛመዱም።',
    passwordTooShort: 'የይለፍ ቃሉ ቢያንስ 8 ቁምፊዎች መሆን አለበት።',
    fillPasswordFields: 'ሁሉንም የይለፍ ቃል ሜዳዎች ይሙሉ።',
    fillCredentialsAlert: 'ሁሉንም የይለፍ ቃል ሜዳዎች ይሙሉ።',
    saving: 'በማስቀመጥ ላይ…',
  },

  om: {
    language: 'Afaan',
    selectLanguage: 'Afaan Filadhu',
    english: 'Afaan Inglish',
    amharic: 'Afaan Amaaraa',
    afanOromo: 'Afaan Oromoo',

    signInToContinue: 'Itti fuufuuf seeni',
    phoneLabel: 'Bilbila / FAN Lak. / TIN Lak.',
    phonePlaceholder: 'Fkn. +251912345678 ykn FANNO-001',
    password: 'Jecha Darbii',
    passwordPlaceholder: 'Jecha Darbii',
    signInBtn: 'Seeni',
    loginHint: 'Lakkoofsa bilbilaa, FAN (dhuunfaa),\nykn TIN (dhaabbata) fayyadami.',
    loginFailed: 'Seenuu Hin Milkoofne',
    loginFailedMsg: 'Seenuu hin milkoofne. Odeeffannoo kee mirkaneessi.',
    fillCredentials: 'Lakkoofsa bilbila/TIN fi jecha darbii galchi.',

    store: 'Kuusaa',
    orders: 'Ajajaalee',
    profile: 'Profaayilii',
    deliveries: 'Geejjiboota',
    customers: 'Maamiltootaa',
    deliverToCustomers: 'Maamiltootaaf Geejjibi',
    blockDelivery: 'Geejjiba Dalaagaa',
    customerDetail: 'Ibsa Maamiltaa',
    back: 'Duubatti',
    unsupportedRole: 'Gahee hin deeggarre. Admin qunnamiiti.',

    editProfile: "Profaayilii Gulaali",
    updateNamePhone: 'Maqaa fi lakkoofsa bilbilaa haaromsi',
    changePassword: "Jecha Darbii Jijjiiri",
    updateAccountPassword: 'Jecha darbii herreegaa haaromsi',
    logout: "Ba'i",
    confirmLogout: "Ba'i",
    areYouSure: 'Mirkanaahuu?',
    cancel: 'Haqi',
    deliveryStaff: 'HOJJATAA GEEJJIBAA',

    firstName: 'Maqaa Jalqabaa',
    firstNamePh: 'Maqaa jalqabaa',
    lastName: 'Maqaa Abbaa',
    lastNamePh: 'Maqaa abbaa',
    phoneNumber: 'Lakkoofsa Bilbilaa',
    phoneNumberPh: '+251912345678 (eeguu yoo barbaadde duwwaa dhiisi)',
    saveChanges: 'Jijjiirama Kuusi',
    currentPassword: 'Jecha Darbii Ammaa',
    currentPasswordPh: 'Jecha darbii ammaa galchi',
    newPassword: 'Jecha Darbii Haaraa',
    newPasswordPh: 'Xiqqaate 8 qubee',
    confirmNewPassword: 'Haaraa Mirkaneessi',
    confirmNewPasswordPh: 'Jecha darbii haaraa irra deebi\'i',
    updatePasswordBtn: 'Jecha Darbii Haaromsi',

    done: 'Xumurameera',
    error: 'Dogoggora',
    required: 'Barbaachisaa',
    mismatch: 'Wal hin simne',
    tooShort: 'Gabaabaa dha',
    permissionNeeded: 'Hayyama Barbaachisa',
    permissionMsg: "Suuraa profaayilii jijjiiruuf maktaba suuraa irratti hayyama kenni.",
    profilePicUpdated: 'Suuraan profaayilii haaromfame.',
    couldNotUploadPhoto: 'Suuraa fe\'uu hin danda\'amne.',
    passwordChangedSuccess: 'Jecha darbii milkaahinaan jijjiirame.',
    profileUpdatedSuccess: 'Profaayiliin milkaahinaan haaromfame.',
    firstNameRequired: 'Maqaan jalqabaa duwwaa ta\'uu hin danda\'u.',
    passwordsMismatch: 'Jechoonni darbii haaraa wal hin simne.',
    passwordTooShort: 'Jecha darbiin xiqqaate qubee 8 ta\'uu qaba.',
    fillPasswordFields: 'Dirreewwan jecha darbii hunda guuti.',
    fillCredentialsAlert: 'Dirreewwan jecha darbii hunda guuti.',
    saving: 'Kuusaa jira…',
  },
}

export default translations
