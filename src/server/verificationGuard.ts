import firebaseConfig from '../../firebase-applet-config.json';

export interface VerifiedStudentRecord {
  userId: string;
  firstName: string;
  lastName: string;
  schoolId: string;
  schoolName: string;
  region: string;
  city: string;
  educationalLevel: string;
  className: string;
  academicYear: string;
  verification: string;
}

type FirestoreValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  mapValue?: { fields?: Record<string, FirestoreValue> };
  arrayValue?: { values?: FirestoreValue[] };
};

function decodeFirestoreFields(fields?: Record<string, FirestoreValue>): Record<string, unknown> {
  if (!fields) return {};
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(fields)) {
    if (val.stringValue !== undefined) result[key] = val.stringValue;
    else if (val.integerValue !== undefined) result[key] = Number(val.integerValue);
    else if (val.doubleValue !== undefined) result[key] = val.doubleValue;
    else if (val.booleanValue !== undefined) result[key] = val.booleanValue;
    else if (val.timestampValue !== undefined) result[key] = val.timestampValue;
    else if (val.mapValue) result[key] = decodeFirestoreFields(val.mapValue.fields);
    else if (val.arrayValue) {
      result[key] = (val.arrayValue.values || []).map((item) =>
        item.stringValue ?? item.doubleValue ?? item.booleanValue ?? decodeFirestoreFields(item.mapValue?.fields)
      );
    }
  }
  return result;
}

export async function fetchFirestoreDocAsUser(
  collectionPath: string,
  docId: string,
  idToken: string
): Promise<Record<string, unknown> | null> {
  const safeCollection = collectionPath.replace(/^\/+|\/+$/g, '');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId || '(default)'
  )}/documents/${safeCollection}/${encodeURIComponent(docId)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`FIRESTORE_ACCESS_ERROR:${res.status}:${errText}`);
  }

  const json = (await res.json()) as { fields?: Record<string, FirestoreValue> };
  return decodeFirestoreFields(json.fields);
}

export async function getStudentByUserId(
  userId: string,
  idToken: string
): Promise<VerifiedStudentRecord | null> {
  const doc = await fetchFirestoreDocAsUser('students', userId, idToken);
  if (!doc) return null;
  return {
    userId: String(doc.userId || userId),
    firstName: String(doc.firstName || ''),
    lastName: String(doc.lastName || ''),
    schoolId: String(doc.schoolId || ''),
    schoolName: String(doc.schoolName || ''),
    region: String(doc.region || ''),
    city: String(doc.city || ''),
    educationalLevel: String(doc.educationalLevel || ''),
    className: String(doc.className || ''),
    academicYear: String(doc.academicYear || ''),
    verification: String(doc.verification || 'NOT_STARTED'),
  };
}

/**
 * Central mandatory backend authorization guard.
 * Enforces that a student cannot access SKAI, grades, exams, planners, or creative studio
 * until their verification status is officially VERIFIED.
 */
export async function requireVerifiedStudent(
  userId: string,
  idToken: string
): Promise<VerifiedStudentRecord> {
  const student = await getStudentByUserId(userId, idToken);

  if (!student) {
    throw new Error('STUDENT_PROFILE_REQUIRED');
  }

  if (student.verification !== 'VERIFIED') {
    throw new Error('STUDENT_VERIFICATION_REQUIRED');
  }

  return student;
}

export async function getUserProfileAsUser(
  userId: string,
  idToken: string
): Promise<Record<string, unknown> | null> {
  return fetchFirestoreDocAsUser('profiles', userId, idToken);
}
