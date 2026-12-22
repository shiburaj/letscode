export interface User {
    id: number;
    name: string;
    email: string;
    role: 'student' | 'teacher' | 'admin';
    teacher_request_status?: 'pending' | 'approved' | 'rejected' | null;
}

export interface PageProps {
    auth: {
        user: User | null;
    };
    flash: {
        success: string | null;
        error: string | null;
    };
    [key: string]: unknown;
}

export interface JudgeLanguage {
    id: number;
    judge0_id: number;
    name: string;
    monaco_language: string;
    default_template?: string;
    starter_code?: string;
}

export interface SampleTestCase {
    id: number;
    case_number: number;
    stdin: string;
    expected_output: string;
    points: number;
}

export interface TeacherTestCase {
    id: number;
    stdin: string;
    expected_output: string;
    is_sample: boolean;
    points: number;
    sort_order: number;
}

export interface SubmissionResultItem {
    id: number;
    case_number: number;
    is_custom: boolean;
    is_sample: boolean;
    points: number;
    passed: boolean;
    judge0_status_id: number | null;
    status_description: string | null;
    time_sec: number | null;
    memory_kb: number | null;
    compile_output: string | null;
    stderr: string | null;
    stdin: string | null;
    expected_output: string | null;
    stdout: string | null;
}

export interface SubmissionItem {
    id: number;
    task_id: number;
    mode: 'run' | 'submit';
    status: 'queued' | 'running' | 'graded' | 'system_error';
    verdict: string | null;
    score: number;
    max_score: number;
    passed_count: number;
    total_count: number;
    max_time_ms: number | null;
    max_memory_kb: number | null;
    error_message: string | null;
    language_id: number;
    language_name: string | null;
    submitted_at: string | null;
    graded_at: string | null;
    source_code?: string;
    student_name?: string;
    student_email?: string;
    results: SubmissionResultItem[];
}
