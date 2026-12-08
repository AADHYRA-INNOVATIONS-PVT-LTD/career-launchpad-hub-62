-- ==============================================================================
-- Migration: 20260607000000_seed_career_roles_and_questions.sql
-- Description: Seeds the 21 AADHYRA INNOVATIONS career roles from JobPage,
--              domain-specific MCQ bank across IT, Data Science, HR, Digital
--              Marketing, Graphic Design, Nursing, Business, plus stdin/stdout
--              coding problems & sample/hidden test cases.
-- Idempotent: Uses ON CONFLICT DO NOTHING / DO UPDATE.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SEED 21 CAREER ROLES
-- ------------------------------------------------------------------------------

INSERT INTO public.career_roles (
  slug, title, company, location, salary_display, experience_display,
  category, job_type, skills, description, requires_coding,
  mcq_count, mcq_time_minutes, coding_count, coding_time_minutes,
  applicants_count, is_hot, sort_order
) VALUES
(
  'java-full-stack-developer',
  'Java Full Stack Developer',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹4.5 - 12 LPA',
  '0-2 Years',
  'IT',
  'Full-time',
  '["Java", "Spring Boot", "React", "REST API", "SQL", "Git"]'::jsonb,
  E'Develop and maintain full-stack web applications using Java, Spring Boot, SQL databases and modern frontend technologies. Work with the development team to build reliable APIs, implement user-facing features, troubleshoot issues and deliver maintainable software.\n\nKey responsibilities:\n• Develop backend services using Java and Spring Boot.\n• Build and maintain REST APIs.\n• Implement frontend features using React or the project''s approved frontend technology.\n• Design and query relational databases.\n• Write readable, maintainable code and participate in code reviews.\n• Debug issues and test application functionality.\n\nRequired skills:\n• Core Java and object-oriented programming.\n• Spring Boot and REST API development.\n• SQL and relational database fundamentals.\n• HTML, CSS and JavaScript fundamentals.\n• Git and debugging.',
  true, 15, 20, 2, 45, 15, false, 1
),
(
  'python-full-stack-developer',
  'Python Full Stack Developer',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹4.5 - 12 LPA',
  '0-2 Years',
  'IT',
  'Full-time',
  '["Python", "Django", "FastAPI", "React", "REST API", "SQL"]'::jsonb,
  E'Develop full-stack applications using Python-based backend technologies, REST APIs, relational databases and modern frontend technologies. Contribute to application design, implementation, testing and maintenance.\n\nKey responsibilities:\n• Develop backend services using Python and an appropriate framework such as Django or FastAPI.\n• Design and maintain REST APIs.\n• Integrate frontend interfaces with backend services.\n• Work with SQL databases and data models.\n• Write unit tests, debug issues and improve application reliability.',
  true, 15, 20, 2, 45, 12, false, 2
),
(
  'artificial-intelligence-developer',
  'Artificial Intelligence Developer',
  'AADHYRA INNOVATIONS',
  'Bangalore / Remote',
  '₹6 - 12 LPA',
  '0-3 Years',
  'IT',
  'Full-time',
  '["Python", "Machine Learning", "LLMs", "NLP", "AI APIs", "Model Evaluation"]'::jsonb,
  E'Develop and integrate AI-powered features into software applications. Work with Python, machine learning concepts, AI APIs and language-model-based systems to build useful, reliable and testable solutions.\n\nKey responsibilities:\n• Develop backend services and integrate AI functionality into applications.\n• Work with Python, data processing and model APIs.\n• Implement AI-powered search, text processing or automation features.\n• Evaluate output quality, reliability and failure cases.',
  true, 15, 20, 2, 45, 17, false, 3
),
(
  'data-science-developer',
  'Data Science Developer',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹5.5 - 11 LPA',
  '0-3 Years',
  'Data Science',
  'Full-time',
  '["Python", "Pandas", "NumPy", "Statistics", "Machine Learning", "Scikit-learn"]'::jsonb,
  E'Analyze datasets and develop data science solutions to support business decisions. Perform data cleaning, exploratory analysis, feature engineering, model development and evaluation as appropriate to project requirements.',
  true, 15, 20, 2, 45, 11, false, 4
),
(
  'data-analyst',
  'Data Analyst',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹4 - 8 LPA',
  '0-2 Years',
  'Data Science',
  'Full-time',
  '["SQL", "Excel", "Power BI", "Data Visualization", "Statistics", "Python"]'::jsonb,
  E'Analyze business data, prepare reports and dashboards, monitor key performance indicators and communicate actionable insights to support business decisions.',
  true, 15, 20, 2, 45, 10, false, 5
),
(
  'embedded-systems-developer',
  'Embedded Systems Developer',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹4.5 - 8.5 LPA',
  '0-2 Years',
  'IT',
  'Full-time',
  '["Embedded C/C++", "Microcontrollers", "Firmware", "UART", "SPI", "I2C"]'::jsonb,
  E'Develop and test embedded software and firmware for microcontroller-based systems. Work with low-level programming, hardware interfaces, communication protocols and debugging tools to build reliable embedded applications.',
  true, 15, 20, 2, 45, 13, false, 6
),
(
  'java-full-stack-trainer',
  'Java Full Stack Trainer',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹4-8 LPA',
  '1-3 Years',
  'IT',
  'Full-time',
  '["Java", "Spring Boot", "React", "Teaching"]'::jsonb,
  'Train students on Java Full Stack Development. Create course content, conduct live sessions, and mentor students through projects and internships.',
  true, 15, 20, 2, 45, 85, true, 7
),
(
  'python-ai-trainer',
  'Python & AI Trainer',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹5-10 LPA',
  '1-3 Years',
  'IT',
  'Full-time',
  '["Python", "TensorFlow", "ML", "Teaching"]'::jsonb,
  'Teach Python, AI/ML concepts to students. Design curriculum, build projects, and guide students through real-world applications.',
  true, 15, 20, 2, 45, 62, true, 8
),
(
  'hr-training-coordinator',
  'HR Training Coordinator',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹3-5 LPA',
  '0-2 Years',
  'HR',
  'Full-time',
  '["Recruitment", "Training", "HRMS", "Communication"]'::jsonb,
  'Coordinate HR training programs, manage student batches, handle placement coordination and employer relations.',
  false, 15, 20, 1, 30, 120, false, 9
),
(
  'digital-marketing-executive',
  'Digital Marketing Executive',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹3.5-6 LPA',
  '0-2 Years',
  'Digital Marketing',
  'Full-time',
  '["SEO", "Google Ads", "Social Media", "Content"]'::jsonb,
  'Manage Aadhyra Innovations''s digital presence. Run campaigns, manage social media, create content, and drive student enrollments.',
  false, 15, 20, 1, 30, 145, true, 10
),
(
  'graphic-designer',
  'Graphic Designer',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹3-5 LPA',
  '0-2 Years',
  'Graphic Design',
  'Full-time',
  '["Photoshop", "Illustrator", "Figma", "Canva"]'::jsonb,
  'Create marketing creatives, course thumbnails, social media posts, and branding materials for Aadhyra Innovations.',
  false, 15, 20, 1, 30, 95, false, 11
),
(
  'nursing-faculty',
  'Nursing Faculty',
  'AADHYRA HEALTH CONNECT',
  'Bangalore',
  '₹4-7 LPA',
  '2-5 Years',
  'Nursing',
  'Full-time',
  '["Clinical Training", "ICU", "Patient Care", "Teaching"]'::jsonb,
  'Teach nursing students clinical procedures, hospital management, and patient care. Conduct practical sessions.',
  false, 15, 20, 1, 30, 45, false, 12
),
(
  'content-creator-curriculum-designer',
  'Content Creator & Curriculum Designer',
  'AADHYRA INNOVATIONS',
  'Work From Home',
  '₹2.5-4 LPA',
  '0-1 Years',
  'Digital Marketing',
  'Full-time',
  '["Content Writing", "Curriculum Design", "Video Script", "Research"]'::jsonb,
  'Create course content, write scripts for training videos, design curriculum for new programs.',
  false, 15, 20, 1, 30, 210, false, 13
),
(
  'student-success-manager',
  'Student Success Manager',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹3-5 LPA',
  '0-2 Years',
  'HR',
  'Full-time',
  '["Communication", "CRM", "Counseling", "Follow-up"]'::jsonb,
  'Guide enrolled students through their learning journey. Handle queries, track progress, and ensure completion.',
  false, 15, 20, 1, 30, 175, false, 14
),
(
  'business-development-executive',
  'Business Development Executive',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹3-6 LPA + Incentives',
  '0-2 Years',
  'Business',
  'Full-time',
  '["Sales", "Lead Generation", "Communication", "CRM"]'::jsonb,
  'Drive business growth through client acquisition, lead generation, and partnership development. Attractive incentives on target achievement. Hybrid work mode available.',
  false, 15, 20, 1, 30, 230, true, 15
),
(
  'business-development-manager',
  'Business Development Manager',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹5-12 LPA + Incentives',
  '2-5 Years',
  'Business',
  'Full-time',
  '["Team Management", "Strategy", "B2B Sales", "Negotiation"]'::jsonb,
  'Lead the business development team, build strategic partnerships, manage key accounts, and drive revenue growth. Incentives + career growth to VP-level roles.',
  false, 15, 20, 1, 30, 110, true, 16
),
(
  'academic-counselor',
  'Academic Counselor',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹2.5-5 LPA + Incentives',
  '0-2 Years',
  'Business',
  'Full-time',
  '["Counseling", "Communication", "Education", "CRM"]'::jsonb,
  'Guide prospective students in choosing the right courses and career paths. Handle inbound inquiries, conduct counseling sessions, and drive enrollments.',
  false, 15, 20, 1, 30, 290, true, 17
),
(
  'career-counsellor',
  'Career Counsellor',
  'AADHYRA INNOVATIONS',
  'Bangalore / Work From Home',
  '₹3-6 LPA + Incentives',
  '0-3 Years',
  'Business',
  'Full-time',
  '["Career Guidance", "Aptitude Assessment", "Mentoring", "Communication"]'::jsonb,
  'Provide career guidance to students and professionals. Conduct aptitude assessments, map career paths, and recommend suitable programs.',
  false, 15, 20, 1, 30, 180, false, 18
),
(
  'sales-executive',
  'Sales Executive',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹2.5-5 LPA + Incentives',
  '0-2 Years',
  'Business',
  'Full-time',
  '["Sales", "Cold Calling", "CRM", "Target Achievement"]'::jsonb,
  'Drive course enrollments through inside sales and field sales. Attractive incentive structure — top performers earn ₹8-15 LPA.',
  false, 15, 20, 1, 30, 350, true, 19
),
(
  'sales-manager',
  'Sales Manager',
  'AADHYRA INNOVATIONS',
  'Bangalore',
  '₹6-15 LPA + Incentives',
  '3-7 Years',
  'Business',
  'Full-time',
  '["Team Leadership", "Sales Strategy", "Revenue Management", "P&L"]'::jsonb,
  'Lead a team of sales executives, set targets, build processes, and drive revenue growth. Direct reporting to VP Sales.',
  false, 15, 20, 1, 30, 65, false, 20
),
(
  'sales-marketing-executive',
  'Sales & Marketing Executive',
  'AADHYRA INNOVATIONS',
  'Bangalore / Hybrid',
  '₹3-6 LPA + Incentives',
  '0-3 Years',
  'Business',
  'Full-time',
  '["Sales", "Digital Marketing", "Lead Generation", "Social Media"]'::jsonb,
  'Dual role combining sales and marketing — generate leads through digital campaigns and convert them into enrollments.',
  false, 15, 20, 1, 30, 275, true, 21
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  company = EXCLUDED.company,
  location = EXCLUDED.location,
  salary_display = EXCLUDED.salary_display,
  experience_display = EXCLUDED.experience_display,
  category = EXCLUDED.category,
  job_type = EXCLUDED.job_type,
  skills = EXCLUDED.skills,
  description = EXCLUDED.description,
  requires_coding = EXCLUDED.requires_coding,
  is_hot = EXCLUDED.is_hot,
  sort_order = EXCLUDED.sort_order;

-- ------------------------------------------------------------------------------
-- 2. SEED DOMAIN-SPECIFIC MCQ QUESTION BANK (15+ QUESTIONS PER CATEGORY)
-- ------------------------------------------------------------------------------
-- Only insert if empty to keep seeding idempotent
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.career_mcq_bank LIMIT 1) THEN
    INSERT INTO public.career_mcq_bank (category, topic, difficulty, question_text, options, correct_option_index, points) VALUES
    -- IT Category (20 questions covering Java, Python, Web, SQL, Git, OS, AI)
    ('IT', 'REST & HTTP', 'easy', 'Which HTTP method is idempotent and typically used to retrieve a resource?', '["POST", "GET", "CONNECT", "PATCH"]'::jsonb, 1, 1),
    ('IT', 'Data Structures', 'easy', 'Which data structure follows the Last-In, First-Out (LIFO) principle?', '["Queue", "Stack", "Linked List", "Hash Map"]'::jsonb, 1, 1),
    ('IT', 'Algorithms', 'medium', 'What is the average-case time complexity of binary search on a sorted array of size n?', '["O(n)", "O(log n)", "O(n log n)", "O(1)"]'::jsonb, 1, 2),
    ('IT', 'SQL', 'easy', 'Which SQL clause is used to filter grouped rows created by GROUP BY?', '["WHERE", "HAVING", "ORDER BY", "DISTINCT"]'::jsonb, 1, 1),
    ('IT', 'Git', 'easy', 'Which Git command creates a new branch and switches to it immediately (modern Git)?', '["git branch -d", "git switch -c", "git fetch --all", "git reset --hard"]'::jsonb, 1, 1),
    ('IT', 'Java / Spring', 'medium', 'In Spring Boot, which annotation marks a class as a RESTful web controller returning JSON?', '["@Repository", "@RestController", "@Entity", "@ComponentScan"]'::jsonb, 1, 2),
    ('IT', 'Java', 'medium', 'Which Java keyword prevents a method from being overridden by a subclass?', '["static", "final", "abstract", "volatile"]'::jsonb, 1, 2),
    ('IT', 'Python', 'easy', 'What is the output type of range(5) in Python 3?', '["list", "range object (lazy sequence)", "tuple", "set"]'::jsonb, 1, 1),
    ('IT', 'Python / FastAPI', 'medium', 'Which library does FastAPI primarily rely on for request validation and type schemas?', '["SQLAlchemy", "Pydantic", "Celery", "NumPy"]'::jsonb, 1, 2),
    ('IT', 'React', 'easy', 'Which React hook is used to perform side effects such as fetching data after render?', '["useMemo", "useEffect", "useRef", "useReducer"]'::jsonb, 1, 1),
    ('IT', 'Databases', 'medium', 'What does ACID stand for in relational database transactions?', '["Atomicity, Consistency, Isolation, Durability", "Availability, Concurrency, Indexing, Durability", "Atomicity, Caching, Integrity, Delivery", "Access, Control, Isolation, Data"]'::jsonb, 0, 2),
    ('IT', 'Security', 'medium', 'Which HTTP status code indicates the user is authenticated but lacks permission to access a resource?', '["401 Unauthorized", "403 Forbidden", "404 Not Found", "422 Unprocessable Entity"]'::jsonb, 1, 2),
    ('IT', 'JavaScript', 'medium', 'What does Array.prototype.map return in JavaScript?', '["Mutates original array in place", "A new array of transformed elements", "A single accumulated value", "Boolean indicating match"]'::jsonb, 1, 2),
    ('IT', 'Cloud & APIs', 'hard', 'Why is storing JWT secrets or service-role keys in frontend Vite env variables (VITE_*) unsafe?', '["Vite strips all strings over 32 chars", "Bundled JS files are publicly visible in the browser", "Browsers block HTTPS requests with keys", "TypeScript rejects uppercase env keys"]'::jsonb, 1, 3),
    ('IT', 'SQL', 'hard', 'Which PostgreSQL feature enforces row-by-row access control per authenticated user?', '["Foreign Key Cascade", "Row Level Security (RLS)", "Materialized Views", "B-Tree Partitioning"]'::jsonb, 1, 3),
    ('IT', 'OOP', 'easy', 'Wrapping data and methods into a single unit while restricting direct access is called?', '["Polymorphism", "Encapsulation", "Inheritance", "Recursion"]'::jsonb, 1, 1),
    ('IT', 'Embedded / Systems', 'medium', 'Which serial communication protocol uses SDA and SCL lines with multi-master addressing?', '["SPI", "I2C", "UART", "CAN"]'::jsonb, 1, 2),
    ('IT', 'AI / ML', 'medium', 'In Large Language Models, what does the "temperature" hyperparameter control?', '["GPU memory allocation", "Randomness/creativity of token sampling", "Context window size", "Model weight precision"]'::jsonb, 1, 2),
    ('IT', 'Testing', 'easy', 'Testing an individual function or component in isolation with mocked dependencies is called?', '["End-to-end testing", "Unit testing", "Load testing", "Penetration testing"]'::jsonb, 1, 1),
    ('IT', 'Networking', 'medium', 'Which port does HTTPS use by default?', '["22", "80", "443", "8080"]'::jsonb, 2, 2),

    -- Data Science Category (16 questions)
    ('Data Science', 'Python / Pandas', 'easy', 'In Pandas, which method returns summary statistics (count, mean, std, min, max) of numeric columns?', '["df.info()", "df.describe()", "df.shape()", "df.head()"]'::jsonb, 1, 1),
    ('Data Science', 'Statistics', 'easy', 'Which measure of central tendency is least affected by extreme outliers?', '["Mean", "Median", "Range", "Variance"]'::jsonb, 1, 1),
    ('Data Science', 'Machine Learning', 'medium', 'When a model performs extremely well on training data but poorly on unseen test data, this is called?', '["Underfitting", "Overfitting", "Regularization", "Normalization"]'::jsonb, 1, 2),
    ('Data Science', 'Classification Metrics', 'medium', 'In medical/fraud detection where false negatives are very costly, which metric is prioritized?', '["Recall (Sensitivity)", "Training Accuracy", "R-squared", "Silhouette Score"]'::jsonb, 0, 2),
    ('Data Science', 'SQL', 'easy', 'Which SQL join returns all rows from the left table and matching rows from the right table?', '["INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN"]'::jsonb, 1, 1),
    ('Data Science', 'BI / Power BI', 'medium', 'In Power BI, what language is used to write calculated columns and measures?', '["VBA", "DAX", "PL/SQL", "GraphQL"]'::jsonb, 1, 2),
    ('Data Science', 'Machine Learning', 'medium', 'Which algorithm is primarily used for unsupervised clustering rather than supervised prediction?', '["Random Forest", "K-Means", "Logistic Regression", "XGBoost"]'::jsonb, 1, 2),
    ('Data Science', 'NumPy', 'easy', 'Why are NumPy arrays significantly faster than standard Python lists for numerical operations?', '["They run on HTML5 canvas", "Contiguous typed memory & vectorized C routines", "They skip floating-point arithmetic", "They compress strings automatically"]'::jsonb, 1, 1),
    ('Data Science', 'Data Cleaning', 'medium', 'Which technique prevents test-set information from leaking into training preprocessing?', '["Fitting scalers on the full dataset before splitting", "Fitting scalers only on training data inside a Pipeline", "Removing random 50% of labels", "Using test accuracy during feature scaling"]'::jsonb, 1, 2),
    ('Data Science', 'Statistics', 'hard', 'What does a p-value less than 0.05 typically indicate in hypothesis testing (at alpha = 0.05)?', '["Null hypothesis is proven 100% true", "Observed data is unlikely under the null hypothesis, rejecting H0", "Sample size is too small", "Correlation equals causation"]'::jsonb, 1, 3),
    ('Data Science', 'Visualization', 'easy', 'Which chart type is best for showing the distribution and outliers of a continuous variable?', '["Pie chart", "Box plot", "Stacked area chart", "Radar chart"]'::jsonb, 1, 1),
    ('Data Science', 'SQL', 'medium', 'Which SQL window function assigns consecutive ranks without gaps for tied values?', '["ROW_NUMBER()", "DENSE_RANK()", "RANK()", "NTILE()"]'::jsonb, 1, 2),
    ('Data Science', 'Regression', 'medium', 'Which metric measures the proportion of variance in the dependent variable explained by the regression model?', '["F1 Score", "R-squared (R²)", "Log Loss", "Precision"]'::jsonb, 1, 2),
    ('Data Science', 'Feature Engineering', 'medium', 'Converting a categorical column like "City" into binary 0/1 indicator columns is known as?', '["Label Smoothing", "One-Hot Encoding", "PCA", "Gradient Clipping"]'::jsonb, 1, 2),
    ('Data Science', 'Excel', 'easy', 'Which Excel function searches for a value in the first column/row and returns a corresponding value cleanly in modern Excel?', '["CONCAT", "XLOOKUP", "COUNTBLANK", "PROPER"]'::jsonb, 1, 1),
    ('Data Science', 'MLOps', 'hard', 'A gradual decline in model accuracy in production because real-world input distributions changed is called?', '["Deadlock", "Data / Concept Drift", "Vanishing Gradient", "Cold Start"]'::jsonb, 1, 3),

    -- HR Category (16 questions)
    ('HR', 'Recruitment', 'easy', 'What does ATS stand for in modern talent acquisition?', '["Automated Training System", "Applicant Tracking System", "Annual Talent Survey", "Assessment Testing Suite"]'::jsonb, 1, 1),
    ('HR', 'Recruitment Metrics', 'medium', 'Which metric measures the average number of days between opening a job requisition and a candidate accepting an offer?', '["Attrition Rate", "Time to Hire", "Cost per Click", "eNPS"]'::jsonb, 1, 2),
    ('HR', 'Payroll & Compliance', 'medium', 'Under Indian statutory compliance, EPF (Employees'' Provident Fund) is generally mandatory for establishments with how many employees?', '["5 or more", "20 or more", "100 or more", "500 or more"]'::jsonb, 1, 2),
    ('HR', 'Onboarding', 'easy', 'Which phase ensures a new hire receives company policies, system access, and role clarity in their first week?', '["Exit Interview", "Onboarding / Induction", "Succession Planning", "Job Evaluation"]'::jsonb, 1, 1),
    ('HR', 'Performance', 'medium', 'What does 360-degree feedback involve?', '["Evaluation only by the CEO", "Feedback from peers, subordinates, managers, and self", "Automated attendance score only", "Annual salary benchmarking"]'::jsonb, 1, 2),
    ('HR', 'Training & L&D', 'medium', 'In the ADDIE instructional design model, what does the "E" stand for?', '["Execution", "Evaluation", "Enrollment", "Efficiency"]'::jsonb, 1, 2),
    ('HR', 'Employee Relations', 'easy', 'Conducting a structured conversation with a departing employee to understand turnover reasons is called?', '["Stay Interview", "Exit Interview", "Panel Screening", "Appraisal"]'::jsonb, 1, 1),
    ('HR', 'Compliance', 'medium', 'Which Act in India mandates an Internal Complaints Committee (ICC) for workplaces with 10 or more employees?', '["Factories Act", "POSH Act, 2013", "Minimum Wages Act", "Shops Act"]'::jsonb, 1, 2),
    ('HR', 'Sourcing', 'easy', 'Proactively searching and contacting passive candidates who have not applied yet is called?', '["Sourcing / Headhunting", "Offboarding", "Payroll Run", "Grievance Handling"]'::jsonb, 0, 1),
    ('HR', 'HRMS', 'easy', 'Which system centralizes employee records, leave tracking, payroll, and attendance?', '["CRM", "HRMS / HRIS", "ERP Inventory", "CMS"]'::jsonb, 1, 1),
    ('HR', 'Compensation', 'medium', 'What does CTC stand for in Indian job offers?', '["Current Tax Calculation", "Cost to Company", "Candidate Training Credit", "Central Transfer Clause"]'::jsonb, 1, 1),
    ('HR', 'Interviewing', 'medium', 'Which structured interview method asks candidates for Situation, Task, Action, and Result?', '["SWOT Method", "STAR Method", "SMART Method", "RACI Method"]'::jsonb, 1, 2),
    ('HR', 'Retention', 'medium', 'What is "regrettable attrition"?', '["Laying off low performers", "Losing high-performing or critical-skill employees unexpectedly", "Seasonal intern completion", "Scheduled retirements"]'::jsonb, 1, 2),
    ('HR', 'Communication', 'easy', 'When coordinating campus drives with colleges, what document summarizes role eligibility, CTC, and hiring rounds?', '["Payslip", "Job Description / Placement Brochure", "Offer Acceptance Form", "Relieving Letter"]'::jsonb, 1, 1),
    ('HR', 'Compliance', 'hard', 'Under the Payment of Gratuity Act (India), an employee is generally eligible for gratuity after completing how many years of continuous service?', '["1 year", "3 years", "5 years", "10 years"]'::jsonb, 2, 3),
    ('HR', 'Analytics', 'hard', 'If a company starts the year with 100 employees and 15 leave during the year (avg headcount 100), what is the annual attrition rate?', '["10%", "15%", "20%", "5%"]'::jsonb, 1, 2),

    -- Digital Marketing Category (16 questions)
    ('Digital Marketing', 'SEO', 'easy', 'What does SEO stand for?', '["Search Engine Optimization", "Social Engagement Outreach", "Site Error Overview", "Sales Execution Order"]'::jsonb, 0, 1),
    ('Digital Marketing', 'Paid Ads', 'easy', 'In Google Ads, what does PPC stand for?', '["Post Per Campaign", "Pay Per Click", "Price Per Conversion", "Page Performance Check"]'::jsonb, 1, 1),
    ('Digital Marketing', 'Metrics', 'medium', 'How is Click-Through Rate (CTR) calculated?', '["(Impressions / Clicks) * 100", "(Clicks / Impressions) * 100", "(Spend / Conversions)", "(Revenue / Clicks)"]'::jsonb, 1, 2),
    ('Digital Marketing', 'SEO', 'medium', 'Which HTML tag helps search engines avoid duplicate content penalties by specifying the preferred URL?', '["<meta robots>", "<link rel=\"canonical\">", "<script async>", "<title>"]'::jsonb, 1, 2),
    ('Digital Marketing', 'Analytics', 'easy', 'In Google Analytics 4 (GA4), which metric counts users who stayed >10s, had a key event, or viewed 2+ pages?', '["Bounce Rate", "Engaged Sessions", "Exit Rate", "Crawl Budget"]'::jsonb, 1, 2),
    ('Digital Marketing', 'Social Media', 'easy', 'Which ad objective is best when you want prospective students to submit their phone/email directly inside Instagram/Facebook?', '["Brand Awareness", "Lead Generation", "Post Boost", "App Installs"]'::jsonb, 1, 1),
    ('Digital Marketing', 'Paid Ads', 'medium', 'What does ROAS stand for?', '["Rate of Audience Sharing", "Return on Ad Spend", "Reach of Active Subscribers", "Ranking on Ad Search"]'::jsonb, 1, 2),
    ('Digital Marketing', 'Content', 'easy', 'What is a CTA in marketing copy?', '["Click Tracking Algorithm", "Call To Action", "Content Target Audit", "Customer Trust Average"]'::jsonb, 1, 1),
    ('Digital Marketing', 'Email Marketing', 'medium', 'Testing two subject lines on small segments before sending the winner to the full list is called?', '["Retargeting", "A/B Testing", "Keyword Stuffing", "Cloaking"]'::jsonb, 1, 2),
    ('Digital Marketing', 'SEO', 'medium', 'Core Web Vitals in Google Search measure?', '["Backlink count only", "Loading speed (LCP), interactivity (INP), and visual stability (CLS)", "Social shares", "Word count"]'::jsonb, 1, 2),
    ('Digital Marketing', 'Tracking', 'medium', 'What parameters are added to URLs (e.g., utm_source, utm_campaign) to track campaign traffic in analytics?', '["SQL parameters", "UTM parameters", "DNS records", "CORS headers"]'::jsonb, 1, 2),
    ('Digital Marketing', 'Funnel', 'easy', 'Showing ads to users who previously visited your course page without enrolling is called?', '["Cold Outreach", "Remarketing / Retargeting", "Organic Indexing", "Affiliate Bidding"]'::jsonb, 1, 1),
    ('Digital Marketing', 'SEO', 'hard', 'Which file tells search engine crawlers which URLs on a domain should or should not be crawled?', '["package.json", "robots.txt", "manifest.json", "favicon.ico"]'::jsonb, 1, 2),
    ('Digital Marketing', 'Copywriting', 'easy', 'Which framework stands for Attention, Interest, Desire, Action?', '["STAR", "AIDA", "OKR", "CRUD"]'::jsonb, 1, 1),
    ('Digital Marketing', 'Conversion', 'hard', 'If an ad campaign spent ₹10,000, generated 500 clicks, and 25 leads, what is the Cost Per Lead (CPL)?', '["₹20", "₹400", "₹200", "₹500"]'::jsonb, 1, 3),
    ('Digital Marketing', 'Content Strategy', 'medium', 'Creating pillar pages linked to supporting cluster articles improves?', '["Server RAM", "Topical authority & internal linking SEO", "Image file size", "Email bounce rate"]'::jsonb, 1, 2),

    -- Graphic Design Category (15 questions)
    ('Graphic Design', 'Color Theory', 'easy', 'Which color mode is standard for digital screens, websites, and social media graphics?', '["CMYK", "RGB", "Pantone Spot", "Grayscale"]'::jsonb, 1, 1),
    ('Graphic Design', 'Print Design', 'easy', 'Which color model is used for commercial offset printing?', '["RGB", "CMYK", "HEX", "HSL"]'::jsonb, 1, 1),
    ('Graphic Design', 'File Formats', 'easy', 'Which file format preserves scalability at any size without pixelation for logos and icons?', '["JPEG", "SVG", "BMP", "GIF"]'::jsonb, 1, 1),
    ('Graphic Design', 'Typography', 'medium', 'The space between all letters uniformly across a block of text is called?', '["Leading", "Tracking", "Bleed", "Rasterizing"]'::jsonb, 1, 2),
    ('Graphic Design', 'Typography', 'medium', 'Adjusting the vertical spacing between lines of text is called?', '["Kerning", "Leading (Line Height)", "Tracking", "Margin"]'::jsonb, 1, 2),
    ('Graphic Design', 'Figma', 'easy', 'In Figma, which feature lets layouts automatically resize and maintain padding when text changes?', '["Auto Layout", "Slice Tool", "Flatten", "Outline Stroke"]'::jsonb, 0, 1),
    ('Graphic Design', 'Figma', 'medium', 'Creating a reusable button master that propagates style updates across all screens uses?', '["Groups", "Components & Variants", "Rulers", "JPEG Export"]'::jsonb, 1, 2),
    ('Graphic Design', 'UI/UX', 'medium', 'According to WCAG AA accessibility standards, normal body text should have at least what contrast ratio against its background?', '["1.5:1", "4.5:1", "10:1", "2.0:1"]'::jsonb, 1, 2),
    ('Graphic Design', 'Layout', 'easy', 'Empty space around design elements that improves readability and visual hierarchy is called?', '["Bleed", "Whitespace (Negative Space)", "Noise", "Drop Shadow"]'::jsonb, 1, 1),
    ('Graphic Design', 'Tools', 'easy', 'Which Adobe application is primarily vector-based for logos and illustrations?', '["Photoshop", "Illustrator", "Premiere Pro", "Audition"]'::jsonb, 1, 1),
    ('Graphic Design', 'Photoshop', 'medium', 'To hide part of a layer non-destructively without permanently erasing pixels, you use a?', '["Eraser Tool", "Layer Mask", "Merge Down", "Sharpen Filter"]'::jsonb, 1, 2),
    ('Graphic Design', 'Print', 'medium', 'Extra image/background area extending ~3mm beyond the trim edge so printed flyers have no white borders is called?', '["Kerning", "Bleed", "Resolution", "Opacity"]'::jsonb, 1, 2),
    ('Graphic Design', 'Resolution', 'easy', 'Standard minimum resolution (DPI/PPI) recommended for crisp print materials is?', '["72 DPI", "300 DPI", "96 DPI", "1500 DPI"]'::jsonb, 1, 1),
    ('Graphic Design', 'Visual Hierarchy', 'medium', 'Using larger font size, bold weight, and accent color on a headline establishes?', '["Rasterization", "Visual Hierarchy", "Compression", "Color Blindness"]'::jsonb, 1, 2),
    ('Graphic Design', 'Branding', 'hard', 'Which guideline document defines logo clear space, brand colors, typography rules, and tone of voice?', '["Sitemap", "Brand Style Guide", "Wireframe", "Invoice"]'::jsonb, 1, 2),

    -- Nursing Category (15 questions)
    ('Nursing', 'Vital Signs', 'easy', 'What is the normal resting heart rate range for a healthy adult?', '["30–50 bpm", "60–100 bpm", "110–140 bpm", "150–180 bpm"]'::jsonb, 1, 1),
    ('Nursing', 'Infection Control', 'easy', 'What is the single most effective measure to prevent healthcare-associated infections (HAIs)?', '["Wearing double caps", "Proper hand hygiene before and after patient contact", "Keeping lights dim", "Routine antibiotics for all"]'::jsonb, 1, 1),
    ('Nursing', 'Emergency / CPR', 'medium', 'According to AHA BLS guidelines for adults, what is the recommended chest compression-to-ventilation ratio for a single rescuer?', '["15:2", "30:2", "5:1", "10:2"]'::jsonb, 1, 2),
    ('Nursing', 'Medication Safety', 'easy', 'Which of the following is part of the standard "Rights" of medication administration?', '["Right Patient, Right Drug, Right Dose, Right Route, Right Time", "Right Room Color", "Right Visitor Count", "Right Insurance Plan"]'::jsonb, 0, 1),
    ('Nursing', 'ICU / Assessment', 'medium', 'Which scale evaluates Eye opening, Verbal response, and Motor response in neurological assessment?', '["Apgar Scale", "Glasgow Coma Scale (GCS)", "Braden Scale", "Pain Numeric Scale"]'::jsonb, 1, 2),
    ('Nursing', 'Patient Safety', 'medium', 'Which assessment tool is commonly used to evaluate a patient''s risk of developing pressure ulcers?', '["Braden Scale", "Snellen Chart", "BMI Formula", "Rinne Test"]'::jsonb, 0, 2),
    ('Nursing', 'Clinical Care', 'medium', 'In which position is a patient with dyspnea (shortness of breath) typically placed to ease lung expansion?', '["Prone flat", "High-Fowler''s position", "Trendelenburg", "Lithotomy"]'::jsonb, 1, 2),
    ('Nursing', 'IV Therapy', 'medium', 'Swelling, coolness, and pallor at an IV insertion site indicate which complication?', '["Phlebitis", "Infiltration", "Anaphylaxis", "Polycythemia"]'::jsonb, 1, 2),
    ('Nursing', 'Vital Signs', 'easy', 'Normal adult oxygen saturation (SpO2) on room air is typically?', '["75–80%", "95–100%", "82–86%", "60–70%"]'::jsonb, 1, 1),
    ('Nursing', 'Triage', 'hard', 'During emergency triage, a patient with airway obstruction or severe respiratory distress is prioritized as?', '["Delayed (Green)", "Immediate / Resuscitation (Red)", "Minor", "Expectant"]'::jsonb, 1, 3),
    ('Nursing', 'Documentation', 'easy', 'Why must clinical nursing notes be documented promptly, accurately, and objectively?', '["To increase paper usage", "Patient continuity of care & legal record integrity", "To replace physician orders", "For marketing brochures"]'::jsonb, 1, 1),
    ('Nursing', 'Biomedical Waste', 'medium', 'In Indian Biomedical Waste Management rules, used sharp needles/blades are disposed of in which puncture-proof container?', '["Yellow bag", "White translucent puncture-proof container", "Black general bin", "Green compost bin"]'::jsonb, 1, 2),
    ('Nursing', 'Pharmacology', 'hard', 'Before administering Digoxin to an adult patient, which parameter should the nurse check first?', '["Apical pulse for 1 full minute", "Pupil reaction only", "Knee reflex", "Hearing acuity"]'::jsonb, 0, 3),
    ('Nursing', 'Communication', 'easy', 'What does SBAR stand for in clinical handover communication?', '["Situation, Background, Assessment, Recommendation", "Symptoms, Blood, Age, Recovery", "Shift, Bed, Allergy, Report", "Safety, Breathing, Airway, Rest"]'::jsonb, 0, 2),
    ('Nursing', 'Endocrinology', 'medium', 'A conscious diabetic patient showing sweating, tremor, and blood glucose of 52 mg/dL should immediately receive?', '["Insulin injection", "Fast-acting oral carbohydrate (e.g., 15g glucose)", "Fasting for 6 hours", "Sedative"]'::jsonb, 1, 2),

    -- Business / Sales / Counseling Category (16 questions)
    ('Business', 'Sales Process', 'easy', 'What does B2B stand for?', '["Back to Basics", "Business to Business", "Buyer to Brand", "Budget to Billing"]'::jsonb, 1, 1),
    ('Business', 'CRM', 'easy', 'What is the primary purpose of a CRM (Customer Relationship Management) tool?', '["Editing video clips", "Tracking leads, follow-ups, pipeline stages, and customer interactions", "Writing SQL compilers", "Managing hospital ICU beds"]'::jsonb, 1, 1),
    ('Business', 'Sales Funnel', 'medium', 'In sales qualification, what does BANT stand for?', '["Budget, Authority, Need, Timeline", "Brand, Analytics, Network, Target", "Buyer, Agent, Negotiation, Trial", "Billing, Account, Number, Tax"]'::jsonb, 0, 2),
    ('Business', 'Counseling', 'easy', 'When an inbound student inquiry says "Your course fee is too high", what is the best consultative response?', '["Hang up immediately", "Acknowledge concern, clarify career goals/ROI, and explain installment/scholarship value", "Argue that other institutes are worse", "Offer an unauthorized 80% discount right away"]'::jsonb, 1, 1),
    ('Business', 'Metrics', 'medium', 'If you contact 200 leads, speak with 80 prospects, and close 16 enrollments, what is your lead-to-enrollment conversion rate?', '["40%", "8%", "20%", "16%"]'::jsonb, 1, 2),
    ('Business', 'Communication', 'easy', 'Listening attentively, paraphrasing the prospect''s problem, and asking open-ended questions is called?', '["Active Listening", "Cold Pushing", "Interrupting", "Script Reading"]'::jsonb, 0, 1),
    ('Business', 'Negotiation', 'medium', 'What is the difference between a feature and a benefit during a sales pitch?', '["There is no difference", "A feature describes what the product has; a benefit explains how it helps the customer succeed", "Benefits are always prices", "Features are only for managers"]'::jsonb, 1, 2),
    ('Business', 'Follow-up', 'easy', 'Why is timely CRM status logging important after every prospect call?', '["To slow down dialing", "Ensures accurate follow-ups, team handovers, and pipeline forecasting", "To delete old leads", "To avoid setting reminders"]'::jsonb, 1, 1),
    ('Business', 'Management', 'medium', 'What does KPI stand for?', '["Key Performance Indicator", "Known Product Inventory", "Key Partnership Invoice", "Knowledge Process Input"]'::jsonb, 0, 1),
    ('Business', 'Strategy', 'medium', 'CAC in business growth stands for?', '["Customer Acquisition Cost", "Annual Credit Check", "Client Account Closure", "Channel Ad Clicks"]'::jsonb, 0, 2),
    ('Business', 'Counseling', 'medium', 'What is the key responsibility of an Academic / Career Counselor?', '["Forcing every student into the costliest course", "Assessing student background, goals, and guiding them to the best-fit career path", "Writing backend database migrations", "Designing print banners"]'::jsonb, 1, 2),
    ('Business', 'Objection Handling', 'medium', 'Which technique follows Listen → Empathize → Clarify → Respond when handling objections?', '["Aggressive closing", "Consultative objection handling", "Spam emailing", "Cold transferring"]'::jsonb, 1, 2),
    ('Business', 'Retention & Upsell', 'hard', 'When Customer Lifetime Value (LTV) is 4x Customer Acquisition Cost (CAC), the unit economics are generally?', '["Unsustainable loss", "Healthy and scalable", "Broken even only", "Impossible to measure"]'::jsonb, 1, 3),
    ('Business', 'B2B Partnerships', 'medium', 'Before pitching a college TPO or corporate partner, what preparation matters most?', '["Memorizing jokes", "Researching their student/hiring needs and tailoring a clear value proposition", "Sending blank emails", "Skipping discovery"]'::jsonb, 1, 2),
    ('Business', 'Revenue', 'easy', 'Revenue remaining after subtracting direct costs of delivering the service is?', '["Gross Profit", "Lead Volume", "Click Rate", "Churn"]'::jsonb, 0, 1),
    ('Business', 'Leadership', 'hard', 'If a sales team has strong lead flow and high demo bookings but low final closures, where should the Sales Manager coach first?', '["Top-of-funnel ad impressions", "Closing, objection handling, and post-demo follow-up", "Changing office furniture", "Stopping all marketing"]'::jsonb, 1, 3);
  END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. SEED CODING PROBLEMS & SAMPLE/HIDDEN TEST CASES (STDIN -> STDOUT)
-- ------------------------------------------------------------------------------

INSERT INTO public.career_coding_problems (
  slug, category, title, description, examples, constraints, starter_code, difficulty
) VALUES
(
  'two-sum-indices',
  'IT',
  'Two Sum (Indices)',
  E'Given an integer n on the first line, n space-separated integers on the second line, and a target integer on the third line, print the 0-based indices (i j) of the two distinct elements that add up to target, separated by a single space.\n\nYou may assume each input has exactly one solution, and i < j.',
  '[
    {"input": "4\n2 7 11 15\n9", "output": "0 1", "explanation": "nums[0] + nums[1] = 2 + 7 = 9"},
    {"input": "3\n3 2 4\n6", "output": "1 2"}
  ]'::jsonb,
  '["2 <= n <= 10^4", "-10^9 <= nums[i] <= 10^9", "Exactly one valid pair exists"]'::jsonb,
  '{
    "python": "import sys\n\ndef solve():\n    data = sys.stdin.read().strip().split()\n    n = int(data[0])\n    nums = list(map(int, data[1:1+n]))\n    target = int(data[1+n])\n    # Write your solution here and print i j\n\nsolve()\n",
    "javascript": "const fs = require(\"fs\");\nconst tokens = fs.readFileSync(0, \"utf8\").trim().split(/\\s+/).map(Number);\nconst n = tokens[0];\nconst nums = tokens.slice(1, 1 + n);\nconst target = tokens[1 + n];\n// Write your solution here and console.log(i + \" \" + j)\n",
    "java": "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        int[] nums = new int[n];\n        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();\n        int target = sc.nextInt();\n        // Write your solution here and System.out.println(i + \" \" + j);\n    }\n}\n",
    "cpp": "#include <iostream>\n#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nint main() {\n    int n; cin >> n;\n    vector<int> nums(n);\n    for (int i = 0; i < n; i++) cin >> nums[i];\n    int target; cin >> target;\n    // Write your solution here and cout << i << \" \" << j << endl;\n    return 0;\n}\n"
  }'::jsonb,
  'easy'
),
(
  'maximum-subarray-sum',
  'IT',
  'Maximum Subarray Sum',
  E'Given an integer n on the first line and n space-separated integers on the second line, find the contiguous subarray (containing at least one number) which has the largest sum and print that sum.',
  '[
    {"input": "9\n-2 1 -3 4 -1 2 1 -5 4", "output": "6", "explanation": "Subarray [4, -1, 2, 1] has the largest sum 6."},
    {"input": "1\n5", "output": "5"}
  ]'::jsonb,
  '["1 <= n <= 10^5", "-10^4 <= nums[i] <= 10^4"]'::jsonb,
  '{
    "python": "import sys\n\ndef solve():\n    data = sys.stdin.read().strip().split()\n    n = int(data[0])\n    nums = list(map(int, data[1:1+n]))\n    # Write your solution here and print the maximum sum\n\nsolve()\n",
    "javascript": "const fs = require(\"fs\");\nconst tokens = fs.readFileSync(0, \"utf8\").trim().split(/\\s+/).map(Number);\nconst n = tokens[0];\nconst nums = tokens.slice(1, 1 + n);\n// Write your solution here and console.log(maxSum)\n",
    "java": "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long[] nums = new long[n];\n        for (int i = 0; i < n; i++) nums[i] = sc.nextLong();\n        // Write your solution here\n    }\n}\n",
    "cpp": "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    int n; cin >> n;\n    vector<long long> nums(n);\n    for (int i = 0; i < n; i++) cin >> nums[i];\n    // Write your solution here\n    return 0;\n}\n"
  }'::jsonb,
  'medium'
),
(
  'valid-palindrome-clean',
  'Data Science',
  'Clean Alphanumeric Palindrome',
  E'Given a single line string s, determine if it is a palindrome after converting all uppercase letters into lowercase and removing all non-alphanumeric characters.\n\nPrint "true" if it is a palindrome, or "false" otherwise.',
  '[
    {"input": "A man, a plan, a canal: Panama", "output": "true"},
    {"input": "race a car", "output": "false"}
  ]'::jsonb,
  '["1 <= s.length <= 10^5", "s consists of printable ASCII characters"]'::jsonb,
  '{
    "python": "import sys\ns = sys.stdin.read().rstrip(\"\\n\")\n# Write your solution here and print true or false\n",
    "javascript": "const fs = require(\"fs\");\nconst s = fs.readFileSync(0, \"utf8\").replace(/\\r?\\n$/, \"\");\n// Write your solution here and console.log(\"true\" or \"false\")\n",
    "java": "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.hasNextLine() ? sc.nextLine() : \"\";\n        // Write your solution here\n    }\n}\n",
    "cpp": "#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string s;\n    getline(cin, s);\n    // Write your solution here\n    return 0;\n}\n"
  }'::jsonb,
  'easy'
)
ON CONFLICT (slug) DO NOTHING;

-- Insert test cases for seeded problems (only if problem has none yet)
DO $$
DECLARE
  v_two_sum UUID;
  v_max_sub UUID;
  v_pal UUID;
BEGIN
  SELECT id INTO v_two_sum FROM public.career_coding_problems WHERE slug = 'two-sum-indices';
  SELECT id INTO v_max_sub FROM public.career_coding_problems WHERE slug = 'maximum-subarray-sum';
  SELECT id INTO v_pal FROM public.career_coding_problems WHERE slug = 'valid-palindrome-clean';

  IF v_two_sum IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.career_coding_test_cases WHERE problem_id = v_two_sum) THEN
    INSERT INTO public.career_coding_test_cases (problem_id, stdin, expected_stdout, is_sample, order_index) VALUES
    (v_two_sum, E'4\n2 7 11 15\n9', '0 1', true, 1),
    (v_two_sum, E'3\n3 2 4\n6', '1 2', true, 2),
    (v_two_sum, E'2\n3 3\n6', '0 1', false, 3),
    (v_two_sum, E'5\n-1 -2 -3 -4 -5\n-8', '2 4', false, 4);
  END IF;

  IF v_max_sub IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.career_coding_test_cases WHERE problem_id = v_max_sub) THEN
    INSERT INTO public.career_coding_test_cases (problem_id, stdin, expected_stdout, is_sample, order_index) VALUES
    (v_max_sub, E'9\n-2 1 -3 4 -1 2 1 -5 4', '6', true, 1),
    (v_max_sub, E'1\n5', '5', true, 2),
    (v_max_sub, E'4\n-5 -2 -9 -3', '-2', false, 3),
    (v_max_sub, E'5\n5 4 -1 7 8', '23', false, 4);
  END IF;

  IF v_pal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.career_coding_test_cases WHERE problem_id = v_pal) THEN
    INSERT INTO public.career_coding_test_cases (problem_id, stdin, expected_stdout, is_sample, order_index) VALUES
    (v_pal, 'A man, a plan, a canal: Panama', 'true', true, 1),
    (v_pal, 'race a car', 'false', true, 2),
    (v_pal, ' ', 'true', false, 3),
    (v_pal, '0P', 'false', false, 4);
  END IF;
END;
$$;
