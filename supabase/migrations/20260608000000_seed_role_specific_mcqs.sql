-- ==============================================================================
-- Migration: 20260608000000_seed_role_specific_mcqs.sql
-- Description: Seeds 20 dedicated role-specific MCQs (career_role_id set)
--              for each of the 21 AADHYRA INNOVATIONS career roles so every role
--              gets domain-accurate randomized MCQs per candidate.
-- Idempotent: Only inserts for roles that do not yet have career_role_id rows.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. JAVA FULL STACK (java-full-stack-developer, java-full-stack-trainer)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Core Java', 'easy', 'Which Java keyword is used to prevent a class from being subclassed?', '["static", "final", "abstract", "private"]', 1, 1),
  ('Core Java', 'easy', 'Which collection in Java stores unique elements with no guaranteed insertion order and O(1) average lookup?', '["ArrayList", "HashSet", "LinkedList", "TreeMap"]', 1, 1),
  ('Core Java', 'medium', 'What is the main difference between == and .equals() on Java String objects?', '["== compares object references while .equals() compares character content", "== compares length while .equals() compares hashCode only", "Both always compare memory addresses", ".equals() only works for primitives"]', 0, 2),
  ('Core Java', 'medium', 'Which Java 8+ functional interface represents a function that accepts one argument and produces a boolean result?', '["Supplier<T>", "Consumer<T>", "Predicate<T>", "Function<T,R>"]', 2, 2),
  ('Core Java', 'medium', 'In Java exception handling, which block always executes whether an exception is thrown or not (unless JVM exits)?', '["catch", "throws", "finally", "assert"]', 2, 2),
  ('Core Java', 'hard', 'Which Map implementation in Java is thread-safe using fine-grained bucket locking rather than locking the entire map?', '["HashMap", "Hashtable", "ConcurrentHashMap", "LinkedHashMap"]', 2, 3),
  ('Spring Boot', 'easy', 'Which annotation marks the main entry class of a Spring Boot application and enables auto-configuration?', '["@SpringBootApplication", "@RestController", "@EntityScan", "@EnableJpa"]', 0, 1),
  ('Spring Boot', 'easy', 'Which Spring annotation injects a bean dependency via constructor, setter, or field?', '["@InjectBean", "@Autowired", "@BeanTarget", "@Override"]', 1, 1),
  ('Spring Boot', 'medium', 'In Spring Web MVC, which annotation extracts a dynamic value from a URL path like /api/jobs/{id}?', '["@RequestParam", "@RequestBody", "@PathVariable", "@RequestHeader"]', 2, 2),
  ('Spring Boot', 'medium', 'Which Spring Data JPA annotation marks a method or class to run within a database transaction?', '["@Transactional", "@Repository", "@Async", "@Scheduled"]', 0, 2),
  ('Spring Boot', 'medium', 'Where are default configuration properties like server.port and spring.datasource.url typically placed in Spring Boot?', '["pom.xml", "src/main/resources/application.properties", "index.html", "WEB-INF/web.xml"]', 1, 1),
  ('Spring Boot', 'hard', 'Which HTTP status code should a Spring Boot REST controller return when a new resource is successfully created via POST?', '["200 OK", "201 Created", "204 No Content", "302 Found"]', 1, 2),
  ('JPA & SQL', 'medium', 'In JPA/Hibernate, what is the N+1 query problem?', '["Inserting N rows plus 1 header row", "Executing 1 query for parent entities followed by N separate queries for each child association", "Using N+1 primary keys on one table", "Running SQL without an ORDER BY clause"]', 1, 3),
  ('SQL', 'easy', 'Which SQL command removes all rows from a table without logging individual row deletions and resets storage faster than DELETE?', '["DROP TABLE", "TRUNCATE TABLE", "ALTER TABLE", "REMOVE ROWS"]', 1, 1),
  ('SQL', 'medium', 'Which type of SQL index enforces uniqueness on a column while speeding up lookups?', '["UNIQUE INDEX", "VIEW INDEX", "TRIGGER INDEX", "CASCADE INDEX"]', 0, 2),
  ('React', 'easy', 'In React, why must list items rendered with .map() include a stable unique key prop?', '["To style items with CSS automatically", "To help React identify which items changed, were added, or were removed during reconciliation", "To encrypt state in localStorage", "To convert JSX into SQL"]', 1, 1),
  ('React', 'medium', 'Which React hook returns a mutable ref object whose .current property persists across renders without triggering re-renders?', '["useState", "useEffect", "useRef", "useContext"]', 2, 2),
  ('REST API', 'easy', 'Which HTTP method is used to completely replace an existing resource at a known URI?', '["GET", "PUT", "OPTIONS", "HEAD"]', 1, 1),
  ('Git', 'easy', 'Which Git command downloads commits, files, and refs from a remote repository without automatically merging them into your working branch?', '["git pull", "git fetch", "git push", "git commit"]', 1, 1),
  ('Java Streams', 'medium', 'Which terminal operation collects elements of a Java Stream into a List?', '["stream.map()", "stream.filter()", "stream.collect(Collectors.toList())", "stream.peek()"]', 2, 2)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug IN ('java-full-stack-developer', 'java-full-stack-trainer')
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 2. PYTHON FULL STACK (python-full-stack-developer)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Core Python', 'easy', 'Which Python data type is immutable and ordered?', '["list", "dict", "tuple", "set"]', 2, 1),
  ('Core Python', 'easy', 'What does the len() function return when called on a Python dictionary?', '["Total bytes in RAM", "Number of key-value pairs", "Sum of all values", "Number of nested lists"]', 1, 1),
  ('Core Python', 'medium', 'What is a Python decorator?', '["A CSS theme for Flask templates", "A function that wraps another function to extend or modify its behavior", "A database migration file", "A keyword to delete variables"]', 1, 2),
  ('Core Python', 'medium', 'Why do Python generators using yield consume far less memory than returning a full list?', '["They compress strings with gzip", "They produce one item lazily at a time instead of storing all items in memory", "They execute on the GPU", "They skip garbage collection"]', 1, 2),
  ('Core Python', 'hard', 'What is the Global Interpreter Lock (GIL) in CPython?', '["A PostgreSQL row lock", "A mutex allowing only one thread to execute Python bytecode at a time in a single process", "A tool that locks pip package versions", "A browser CORS header"]', 1, 3),
  ('Django', 'easy', 'Which command creates new Django database migration files after modifying models.py?', '["python manage.py runserver", "python manage.py makemigrations", "python manage.py collectstatic", "python manage.py createsuperuser"]', 1, 1),
  ('Django', 'easy', 'In Django MTV architecture, which file maps URL paths to view functions or classes?', '["models.py", "urls.py", "settings.py", "admin.py"]', 1, 1),
  ('Django', 'medium', 'In Django ORM, what is the difference between .get() and .filter()?', '["get() returns a single matching object and raises DoesNotExist/MultipleObjectsReturned; filter() returns a QuerySet", "filter() only works on integers", "get() mutates the database", "There is no difference"]', 0, 2),
  ('Django', 'medium', 'Which Django QuerySet method reduces N+1 queries by performing a SQL JOIN for ForeignKey/OneToOne relations?', '["select_related()", "defer()", "only()", "values_list()"]', 0, 2),
  ('FastAPI', 'easy', 'FastAPI relies on which Python library for automatic request body validation and OpenAPI schema generation?', '["BeautifulSoup", "Pydantic", "Matplotlib", "Tkinter"]', 1, 1),
  ('FastAPI', 'medium', 'What ASGI server is most commonly used to run FastAPI applications in production/development?', '["Gunicorn only", "Uvicorn", "Apache Tomcat", "Nginx PHP-FPM"]', 1, 2),
  ('FastAPI', 'medium', 'Which FastAPI feature lets you share database sessions or auth checks cleanly across route handlers?', '["Depends() dependency injection", "eval()", "global variables", "pickle"]', 0, 2),
  ('Python Packaging', 'easy', 'Why should you create a virtual environment (venv) per Python project?', '["To increase CPU clock speed", "To isolate project dependencies and avoid version conflicts globally", "To compile Python into Java bytecode", "To bypass HTTPS"]', 1, 1),
  ('REST & Auth', 'medium', 'When returning a list of users from a Python REST API, what should NEVER be serialized into the JSON response?', '["user_id", "full_name", "password_hash", "created_at"]', 2, 1),
  ('SQL', 'medium', 'Which SQL constraint ensures a column value in one table must match an existing primary/unique key in another table?', '["CHECK", "FOREIGN KEY", "DEFAULT", "NOT NULL"]', 1, 2),
  ('SQL', 'medium', 'Which SQL clause filters rows BEFORE grouping/aggregation takes place?', '["HAVING", "WHERE", "LIMIT", "ORDER BY"]', 1, 2),
  ('React', 'easy', 'What does JSX compile to in a React + Vite frontend?', '["Python classes", "React.createElement / jsx runtime JavaScript calls", "PostgreSQL stored procedures", "Plain CSS stylesheets"]', 1, 1),
  ('React', 'medium', 'When fetching data inside React useEffect, why is an AbortController or cleanup flag recommended?', '["To make the CSS darker", "To prevent stale state updates if the component unmounts before the fetch resolves", "To disable browser caching", "To block keyboard shortcuts"]', 1, 2),
  ('Testing', 'easy', 'Which Python testing framework uses simple assert statements and fixtures out of the box?', '["pytest", "JUnit", "Jasmine", "Mockito"]', 0, 1),
  ('Async Python', 'hard', 'In Python asyncio, what happens if you call a blocking time.sleep(5) directly inside an async def coroutine?', '["It runs in a separate OS process automatically", "It blocks the entire event loop for 5 seconds", "It speeds up all other coroutines", "Python converts it to await asyncio.sleep(5)"]', 1, 3)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'python-full-stack-developer'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 3. ARTIFICIAL INTELLIGENCE DEVELOPER & PYTHON & AI TRAINER
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Machine Learning', 'easy', 'Which type of machine learning uses labeled input-output pairs during training?', '["Unsupervised Learning", "Supervised Learning", "Reinforcement Learning", "Clustering"]', 1, 1),
  ('Machine Learning', 'medium', 'What is the purpose of splitting data into training, validation, and test sets?', '["To double dataset size", "To tune hyperparameters on validation data while keeping an unbiased final evaluation on test data", "To remove null values automatically", "To encrypt target labels"]', 1, 2),
  ('Deep Learning', 'easy', 'Which activation function outputs max(0, x) and is widely used in hidden layers of neural networks?', '["Sigmoid", "ReLU", "Softmax", "Tanh"]', 1, 1),
  ('Deep Learning', 'medium', 'Which output layer activation function turns raw logits into a probability distribution summing to 1 across multiple classes?', '["ReLU", "Linear", "Softmax", "Dropout"]', 2, 2),
  ('Deep Learning', 'medium', 'What is Dropout in neural network training?', '["Deleting training rows randomly forever", "Randomly zeroing a fraction of neuron activations during training to reduce overfitting", "Stopping training after 1 epoch", "Lowering learning rate to zero"]', 1, 2),
  ('NLP & Transformers', 'medium', 'What core mechanism allows Transformer models to weigh relationships between all tokens in a sequence simultaneously?', '["Convolutional Pooling", "Self-Attention", "K-Means Clustering", "Decision Stumps"]', 1, 2),
  ('LLMs', 'easy', 'What is a "token" in Large Language Models?', '["A physical hardware key", "A sub-word, word, or character unit processed by the model", "Only a full paragraph", "An SQL primary key"]', 1, 1),
  ('LLMs', 'medium', 'In LLM generation, what does setting temperature closer to 0 (e.g. 0.0–0.2) achieve?', '["More random and unpredictable text", "More deterministic, focused, and consistent outputs", "Larger context window", "Faster network bandwidth"]', 1, 2),
  ('LLMs & RAG', 'medium', 'What does RAG (Retrieval-Augmented Generation) solve for LLM applications?', '["Compressing PNG images", "Grounding LLM answers in up-to-date or private external documents retrieved via vector/keyword search", "Replacing Python with HTML", "Eliminating HTTP APIs"]', 1, 2),
  ('LLMs & RAG', 'medium', 'What is the role of text embeddings in semantic search?', '["Converting text into dense numerical vectors so similar meanings sit close together in vector space", "Encrypting passwords with SHA-256", "Formatting Markdown headings", "Sorting rows alphabetically"]', 0, 2),
  ('LLMs & Reliability', 'easy', 'When an LLM confidently invents a non-existent citation, API, or fact, it is called?', '["Quantization", "Hallucination", "Tokenization", "Distillation"]', 1, 1),
  ('LLMs & Safety', 'hard', 'How do you mitigate prompt injection in an AI backend?', '["Trust all user input inside system prompts", "Separate system instructions from untrusted user text, validate tool arguments/outputs with schemas, and enforce least privilege", "Disable HTTPS", "Increase temperature to 2.0"]', 1, 3),
  ('Model Evaluation', 'medium', 'Why is accuracy a misleading metric on an imbalanced dataset where 99% of samples are negative?', '["Accuracy ignores true positives", "A naive model predicting negative every time gets 99% accuracy while missing 100% of positive cases", "Accuracy can exceed 100%", "Accuracy requires unsupervised labels"]', 1, 2),
  ('Model Evaluation', 'medium', 'Which metric balances Precision and Recall as their harmonic mean?', '["MSE", "F1 Score", "MAE", "R-squared"]', 1, 2),
  ('AI APIs', 'easy', 'Which feature lets an LLM return structured parameters matching a predefined JSON schema for backend automation?', '["Function / Tool Calling", "CSS Grid", "SVG Path", "DNS Lookup"]', 0, 1),
  ('Python AI', 'easy', 'In PyTorch, what method computes gradients during backpropagation?', '["model.eval()", "loss.backward()", "optimizer.zero_grad()", "torch.save()"]', 1, 1),
  ('Python AI', 'medium', 'Why is calling optimizer.zero_grad() needed before backward() in a PyTorch training step?', '["To reset weights to random values", "Because PyTorch accumulates gradients by default across backward passes", "To clear GPU VRAM cache", "To switch to test mode"]', 1, 2),
  ('NLP', 'medium', 'Which similarity metric is most commonly used to compare two normalized embedding vectors?', '["Cosine Similarity", "Levenshtein Edit Distance", "Hamming Code", "Bubble Sort"]', 0, 2),
  ('MLOps', 'hard', 'What technique reduces LLM memory footprint by storing weights in 4-bit or 8-bit integers instead of 16/32-bit floats?', '["Backpropagation", "Quantization", "Stemming", "One-Hot Encoding"]', 1, 3),
  ('Teaching / Evaluation', 'easy', 'When evaluating an AI response pipeline, what is a "golden dataset"?', '["A table with only missing values", "A curated set of representative inputs and expected reference outputs used to benchmark changes", "Random noise logs", "Unused database backups"]', 1, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug IN ('artificial-intelligence-developer', 'python-ai-trainer')
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 4. DATA SCIENCE DEVELOPER (data-science-developer)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Pandas', 'easy', 'In Pandas, which method removes rows containing missing (NaN) values?', '["df.fillna()", "df.dropna()", "df.isna()", "df.describe()"]', 1, 1),
  ('Pandas', 'medium', 'In Pandas, what is the difference between .loc[] and .iloc[]?', '["loc selects by label/boolean mask while iloc selects strictly by integer position", "iloc selects by column name", "loc only works on Series", "There is no difference"]', 0, 2),
  ('Pandas', 'medium', 'Which Pandas method aggregates rows by a category column like department to compute mean salary?', '["df.pivot()", "df.groupby(\"department\")[\"salary\"].mean()", "df.sort_values()", "df.drop_duplicates()"]', 1, 2),
  ('NumPy', 'easy', 'What does arr.shape return for a 2D NumPy array with 100 rows and 5 columns?', '["(5, 100)", "(100, 5)", "500", "[100]"]', 1, 1),
  ('NumPy', 'medium', 'What is NumPy broadcasting?', '["Sending arrays over WebSockets", "Automatic expansion of compatible smaller array shapes during element-wise operations", "Sorting arrays in place", "Converting arrays to CSV"]', 1, 2),
  ('Statistics', 'easy', 'What does standard deviation measure?', '["The middle value of sorted data", "Average spread/dispersion of data points around the mean", "The most frequent value", "Total sample count"]', 1, 1),
  ('Statistics', 'medium', 'In a right-skewed (positively skewed) distribution like income, how do mean and median typically compare?', '["Mean < Median", "Mean > Median", "Mean always equals 0", "Median does not exist"]', 1, 2),
  ('Statistics', 'hard', 'What is Type I error (false positive) in hypothesis testing?', '["Failing to reject a false null hypothesis", "Rejecting a true null hypothesis", "Using too many features", "Underfitting the training set"]', 1, 3),
  ('Scikit-learn', 'easy', 'Which Scikit-learn method fits a model to training features X and target y?', '["model.predict(X)", "model.fit(X, y)", "model.transform(X)", "model.score(X)"]', 1, 1),
  ('Scikit-learn', 'medium', 'Why should preprocessing steps (like StandardScaler) and the estimator be wrapped inside sklearn.pipeline.Pipeline?', '["To prevent data leakage during cross-validation and ensure consistent transform at inference", "To bypass Python syntax checks", "To turn regression into clustering", "To plot bar charts"]', 0, 2),
  ('Feature Engineering', 'medium', 'Which scaling method scales features to a fixed range such as [0, 1]?', '["StandardScaler (Z-score)", "MinMaxScaler", "OneHotEncoder", "PCA"]', 1, 2),
  ('Modeling', 'medium', 'What is the key idea behind Random Forest compared to a single Decision Tree?', '["It trains one very deep tree without sampling", "It averages predictions of many trees trained on bootstrap samples and random feature subsets to reduce variance", "It ignores all categorical features", "It only works for 2 rows"]', 1, 2),
  ('Modeling', 'medium', 'In Regularization, what is a key property of L1 (Lasso) penalty compared to L2 (Ridge)?', '["L1 can shrink less important feature weights exactly to zero (feature selection)", "L1 only works on images", "L2 sets all weights to 1", "Neither affects overfitting"]', 0, 2),
  ('Cross-Validation', 'medium', 'In 5-fold StratifiedKFold cross-validation for classification, what does "Stratified" guarantee?', '["Each fold runs 5x faster", "Each fold preserves roughly the same target class proportions as the full dataset", "Features are sorted alphabetically", "Missing values are dropped automatically"]', 1, 2),
  ('Metrics', 'easy', 'Which metric is commonly used to evaluate regression models and penalizes larger errors more heavily?', '["RMSE / MSE", "ROC-AUC", "Confusion Matrix", "Silhouette Score"]', 0, 1),
  ('Metrics', 'medium', 'What does an ROC-AUC score of 0.5 indicate for a binary classifier?', '["Perfect separation", "Performance no better than random guessing", "Zero false positives", "100% recall"]', 1, 2),
  ('Dimensionality Reduction', 'hard', 'What does PCA (Principal Component Analysis) find?', '["Exact class labels", "Orthogonal directions (components) capturing maximum variance in the data", "SQL foreign keys", "Missing timestamps"]', 1, 3),
  ('EDA', 'easy', 'Which Python library is built on Matplotlib and provides high-level statistical plots like heatmaps and pairplots?', '["Seaborn", "Flask", "SQLite", "FastAPI"]', 0, 1),
  ('Unsupervised Learning', 'medium', 'In K-Means clustering, how is the Elbow Method used?', '["To choose the number of clusters k by plotting inertia vs k", "To encrypt clusters", "To normalize text tokens", "To split train/test rows"]', 0, 2),
  ('Data Leakage', 'hard', 'Including a post-event column (e.g. "loan_charged_off_date") when predicting loan default at application time is an example of?', '["Target / Future Data Leakage", "Regularization", "Bagging", "Gradient Descent"]', 0, 3)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'data-science-developer'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 5. DATA ANALYST (data-analyst)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('SQL', 'easy', 'Which SQL keyword removes duplicate values in the result of a SELECT query?', '["UNIQUE", "DISTINCT", "GROUP", "ONLY"]', 1, 1),
  ('SQL', 'easy', 'Which SQL join returns only rows that have matching values in BOTH tables?', '["INNER JOIN", "LEFT JOIN", "FULL OUTER JOIN", "CROSS JOIN"]', 0, 1),
  ('SQL', 'medium', 'Which SQL clause filters aggregated groups (for example, departments with COUNT(*) > 5)?', '["WHERE", "HAVING", "ORDER BY", "UNION"]', 1, 2),
  ('SQL', 'medium', 'What does COALESCE(discount, 0) do in SQL?', '["Deletes rows where discount is null", "Returns 0 whenever discount is NULL", "Multiplies discount by 0", "Sorts nulls first"]', 1, 2),
  ('SQL', 'medium', 'What is a CTE (Common Table Expression) defined with WITH in SQL?', '["A permanent physical index", "A named temporary result set scoped to a single query for readability", "A database user role", "A backup trigger"]', 1, 2),
  ('SQL', 'hard', 'What is the difference between RANK() and DENSE_RANK() when two rows tie for 1st place?', '["RANK() skips 2 and assigns 3 next; DENSE_RANK() assigns 2 next with no gaps", "DENSE_RANK() skips numbers; RANK() has no gaps", "Both assign 1, 2", "RANK() only works on text"]', 0, 3),
  ('Excel', 'easy', 'Which Excel feature lets you summarize, group, and cross-tabulate thousands of rows interactively without formulas?', '["Conditional Formatting", "Pivot Table", "Spell Check", "Page Break"]', 1, 1),
  ('Excel', 'easy', 'In Excel, what does $A$1 represent in a formula?', '["Currency format only", "An absolute cell reference that stays fixed when copied across cells", "A hidden sheet", "An error value"]', 1, 1),
  ('Excel', 'medium', 'Which modern Excel lookup function replaces VLOOKUP and searches left or right with built-in not-found handling?', '["HLOOKUP", "XLOOKUP", "CONCATENATE", "PROPER"]', 1, 2),
  ('Excel', 'medium', 'Which Excel function counts cells in a range that meet multiple conditions across different columns?', '["COUNT", "COUNTA", "COUNTIFS", "SUM"]', 2, 2),
  ('Power BI', 'easy', 'In Power BI, what tool is used to import, clean, split, and transform raw datasets before loading into the model?', '["Power Query Editor", "DAX Studio only", "SQL Server Agent", "PowerPoint"]', 0, 1),
  ('Power BI', 'medium', 'What is the recommended data modeling schema for Power BI analytical models?', '["Single flat 200-column table always", "Star Schema (central Fact table linked to Dimension tables)", "Unconnected circular tables", "Many-to-many everything"]', 1, 2),
  ('Power BI', 'medium', 'In Power BI DAX, what is the difference between a Calculated Column and a Measure?', '["Calculated Columns are computed row-by-row and stored in the model; Measures evaluate dynamically based on filter context", "Measures cannot use SUM()", "Calculated Columns never use RAM", "There is no difference"]', 0, 2),
  ('Power BI', 'hard', 'Which DAX function modifies or overrides filter context during a calculation (e.g., Total Sales for Region = ''South'')?', '["CONCATENATE()", "CALCULATE()", "LEN()", "TODAY()"]', 1, 3),
  ('Data Visualization', 'easy', 'Which chart is best suited to show a monthly revenue trend over time?', '["Pie chart", "Line chart", "Scatter plot", "Treemap"]', 1, 1),
  ('Data Visualization', 'easy', 'Which chart best visualizes the correlation/relationship between two continuous numeric variables (e.g., ad spend vs sales)?', '["Scatter plot", "Pie chart", "Donut chart", "Stacked bar"]', 0, 1),
  ('Statistics', 'easy', 'If a dataset has values [10, 12, 14, 16, 100], which summary measure best represents a typical value?', '["Mean (30.4)", "Median (14)", "Max (100)", "Range (90)"]', 1, 1),
  ('Data Quality', 'medium', 'Before building an executive KPI dashboard, what should an analyst do first after pulling raw data?', '["Pick bright 3D pie charts", "Audit missing values, duplicates, date formats, and reconcile totals against source records", "Delete every outlier blindly", "Hide axis labels"]', 1, 2),
  ('Python Analytics', 'medium', 'In Python, which library is standard for loading CSV/Excel data into DataFrames for cleaning and aggregation?', '["Pandas", "Pygame", "Requests", "Flask"]', 0, 1),
  ('Business Metrics', 'medium', 'Month-over-Month (MoM) growth rate from ₹80,000 in Jan to ₹100,000 in Feb is?', '["20%", "25%", "80%", "12.5%"]', 1, 2)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'data-analyst'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 6. EMBEDDED SYSTEMS DEVELOPER (embedded-systems-developer)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Embedded C', 'easy', 'Why is the volatile keyword used on memory-mapped hardware register pointers or ISR-shared flags in C?', '["To store the variable in Flash ROM", "To prevent the compiler from optimizing away reads/writes because the value can change externally", "To double variable bit width", "To allocate memory on the heap"]', 1, 1),
  ('Embedded C', 'easy', 'Which bitwise operation sets bit 3 of an unsigned 8-bit register REG without modifying other bits?', '["REG &= ~(1U << 3);", "REG |= (1U << 3);", "REG ^= (1U << 3);", "REG = (1U << 3);"]', 1, 1),
  ('Embedded C', 'medium', 'Which bitwise operation clears bit 2 of an unsigned register REG while preserving all other bits?', '["REG |= (1U << 2);", "REG &= ~(1U << 2);", "REG >>= 2;", "REG = ~REG;"]', 1, 2),
  ('Embedded C', 'medium', 'Why is dynamic memory allocation (malloc/free) generally avoided in safety-critical bare-metal firmware?', '["C does not have malloc", "Risk of heap fragmentation, non-deterministic timing, and out-of-memory failures", "Malloc only works on 64-bit CPUs", "It disables GPIO pins"]', 1, 2),
  ('Embedded C', 'medium', 'What does the static keyword do when applied to a global variable at file scope in C?', '["Makes it visible across all files", "Restricts its linkage to that single translation unit (file)", "Moves it into CPU cache forever", "Makes it read-only constant"]', 1, 2),
  ('Microcontrollers', 'easy', 'What is the purpose of a Watchdog Timer (WDT) in an embedded system?', '["Measure Wi-Fi bandwidth", "Reset the microcontroller automatically if firmware hangs and fails to refresh the timer", "Convert analog voltage to digital", "Encrypt UART frames"]', 1, 1),
  ('Microcontrollers', 'medium', 'Why should an Interrupt Service Routine (ISR) be kept as short and fast as possible?', '["Long ISRs block or delay other interrupts and degrade real-time responsiveness", "ISRs cannot read integers", "Compilers forbid more than 2 lines", "Flash memory erases during long ISRs"]', 0, 2),
  ('Microcontrollers', 'easy', 'What does ADC stand for in microcontrollers?', '["Asynchronous Data Bus", "Analog-to-Digital Converter", "Automatic Device Clock", "Active Drain Current"]', 1, 1),
  ('Microcontrollers', 'medium', 'How does PWM (Pulse Width Modulation) control motor speed or LED brightness?', '["By changing DC supply frequency only", "By varying the duty cycle (percentage of ON time) of a fixed-frequency square wave", "By reversing ground and VCC", "By using I2C packets"]', 1, 2),
  ('Protocols: UART', 'easy', 'How many data wires (excluding ground) does standard full-duplex UART communication use?', '["1 (SDA)", "2 (TX and RX)", "4 (MOSI, MISO, SCLK, CS)", "8 parallel lines"]', 1, 1),
  ('Protocols: UART', 'medium', 'In UART communication, both transmitter and receiver must agree on which parameter since there is no shared clock wire?', '["I2C slave address", "Baud rate (plus data bits, parity, stop bits)", "Chip select polarity", "PWM duty cycle"]', 1, 2),
  ('Protocols: I2C', 'easy', 'Which two signal lines form an I2C bus?', '["TX and RX", "SDA (Data) and SCL (Clock)", "MOSI and MISO", "CAN_H and CAN_L"]', 1, 1),
  ('Protocols: I2C', 'medium', 'Why do I2C SDA and SCL lines require external pull-up resistors?', '["Because I2C drivers are open-drain/open-collector and can only pull lines LOW", "To increase voltage to 24V", "To enable full-duplex simultaneous transfer", "To terminate RF reflections"]', 0, 2),
  ('Protocols: SPI', 'easy', 'Which protocol uses MOSI, MISO, SCLK, and Chip Select (CS/SS) lines and supports full-duplex high-speed transfer?', '["UART", "I2C", "SPI", "RS-232"]', 2, 1),
  ('Protocols: SPI', 'medium', 'In SPI, how does a master select which of 3 connected slave devices to talk to?', '["By sending a 7-bit address byte over MOSI", "By pulling that specific slave''s dedicated Chip Select (CS) line LOW", "By changing baud rate", "By toggling VCC"]', 1, 2),
  ('Memory Architecture', 'medium', 'In typical ARM Cortex-M microcontrollers, where are compiled program instructions and const lookup tables stored?', '["SRAM", "Flash Memory", "EEPROM cache only", "CPU General Registers"]', 1, 2),
  ('Electronics & GPIO', 'easy', 'What happens if a microcontroller input pin connected to a push button is left floating without a pull-up or pull-down resistor?', '["It always reads exact 0", "Electrical noise causes unpredictable erratic HIGH/LOW readings", "It charges the battery", "It converts to SPI mode"]', 1, 1),
  ('RTOS', 'medium', 'In an RTOS like FreeRTOS, what is priority inversion?', '["A high-priority task gets blocked waiting on a resource held by a low-priority task that is preempted by medium-priority tasks", "A task running backwards", "Stack growing upward", "Clock speed halving"]', 0, 3),
  ('Debugging', 'easy', 'Which hardware interface allows step-by-step breakpoints, register inspection, and flashing on ARM microcontrollers?', '["SWD / JTAG", "HDMI", "VGA", "Bluetooth Audio"]', 0, 1),
  ('Firmware Reliability', 'hard', 'Why is button "debouncing" needed in firmware when reading mechanical switches?', '["Mechanical contacts physically bounce for several milliseconds, causing multiple false edge triggers", "To increase current draw", "To slow down the ADC", "To disable timers"]', 0, 2)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'embedded-systems-developer'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 7. HR TRAINING COORDINATOR (hr-training-coordinator)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Recruitment', 'easy', 'What does ATS stand for in HR operations?', '["Automated Training System", "Applicant Tracking System", "Annual Talent Survey", "Assessment Test Sheet"]', 1, 1),
  ('Training Coordination', 'easy', 'What is the primary goal of a Training Needs Analysis (TNA)?', '["Cutting all training budgets", "Identifying skill gaps between current performance and required job standards", "Issuing warning letters", "Running monthly payroll"]', 1, 1),
  ('Training Models', 'medium', 'In the ADDIE training model, what are the five phases in order?', '["Assess, Design, Deploy, Inspect, Exit", "Analyze, Design, Develop, Implement, Evaluate", "Apply, Decide, Deliver, Interview, Enroll", "Approve, Document, Draft, Instruct, End"]', 1, 2),
  ('Training Evaluation', 'medium', 'In Kirkpatrick''s 4-level training evaluation model, Level 1 (Reaction) measures?', '["Return on Investment in rupees", "How participants felt about the training experience and trainer", "Long-term company revenue", "Payroll tax accuracy"]', 1, 2),
  ('Placement Coordination', 'easy', 'Before scheduling students for an employer placement drive, what must the coordinator verify?', '["Only their favorite color", "Eligibility criteria, updated resume, assessment readiness, and interview slot confirmation", "Their home electricity bill", "Social media likes"]', 1, 1),
  ('HRMS', 'easy', 'Which tool centralizes batch attendance, employee records, leave, and onboarding workflows?', '["HRMS / HRIS", "IDE Compiler", "Photoshop", "DNS Server"]', 0, 1),
  ('Onboarding', 'easy', 'What is employee onboarding / induction?', '["Conducting termination paperwork", "Structured process of integrating new hires/trainees into company culture, policies, and tools", "Calculating GST", "Posting job ads"]', 1, 1),
  ('Interviewing', 'easy', 'What does the STAR technique stand for during behavioral interviews?', '["Situation, Task, Action, Result", "Skill, Training, Aptitude, Review", "Start, Test, Assess, Report", "Source, Track, Apply, Recruit"]', 0, 1),
  ('Compliance', 'medium', 'Under India''s POSH Act, 2013, an Internal Complaints Committee (ICC) is mandatory for organizations with?', '["5 or more employees", "10 or more employees", "50 or more employees", "100 or more employees"]', 1, 2),
  ('Compliance', 'medium', 'What does EPF stand for in Indian statutory payroll compliance?', '["Employee Performance File", "Employees'' Provident Fund", "External Placement Fee", "Executive Payroll Form"]', 1, 1),
  ('Compliance', 'hard', 'Under the Payment of Gratuity Act in India, how many years of continuous service generally make an employee eligible?', '["1 year", "3 years", "5 years", "7 years"]', 2, 3),
  ('HR Metrics', 'medium', 'What does "Time to Fill" measure in recruitment?', '["Days from job requisition approval until an offer is accepted", "Duration of lunch break", "Hours spent on payroll software", "Length of resume PDF"]', 0, 2),
  ('HR Metrics', 'medium', 'If a training batch starts with 50 students and 45 complete all modules and assessments, what is the batch completion rate?', '["45%", "90%", "85%", "50%"]', 1, 2),
  ('Employer Relations', 'easy', 'When sharing shortlisted student profiles with a hiring partner, what makes the shortlist most effective?', '["Sending unscreened random resumes", "Sharing pre-assessed, role-matched profiles with skill scores and availability", "Sending only names without resumes", "Waiting 3 weeks to reply"]', 1, 1),
  ('Sourcing', 'easy', 'Reaching out to qualified candidates who are not actively applying on job boards is called?', '["Passive Sourcing", "Offboarding", "Exit Interviewing", "Payroll Auditing"]', 0, 1),
  ('Employee Relations', 'easy', 'What is the purpose of a "Stay Interview"?', '["To fire an employee", "To understand why current employees stay and address concerns before they resign", "To negotiate office rent", "To verify college certificates"]', 1, 1),
  ('Communication', 'medium', 'When a scheduled employer interview needs rescheduling, what is best HR practice?', '["Inform nobody and let candidates wait", "Notify both the candidate and interviewer promptly with revised slot options and confirmation", "Cancel the candidate''s account", "Blame the internet"]', 1, 2),
  ('Documentation', 'easy', 'Which document formally states designation, compensation (CTC), joining date, and terms of employment?', '["Offer Letter", "Exit Checklist", "Attendance Sheet", "Training Slide Deck"]', 0, 1),
  ('Attrition', 'hard', 'If average headcount is 200 and 30 employees leave in a year, what is the annual attrition rate?', '["10%", "15%", "20%", "30%"]', 1, 2),
  ('Scheduling', 'easy', 'To avoid double-booking trainers across multiple batches, what should an HR coordinator maintain?', '["A centralized batch & trainer calendar with conflict checks", "Verbal guesses only", "Sticky notes without dates", "Separate unshared spreadsheets"]', 0, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'hr-training-coordinator'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 8. STUDENT SUCCESS MANAGER (student-success-manager)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Student Success', 'easy', 'What is the primary responsibility of a Student Success Manager?', '["Writing backend SQL migrations", "Guiding enrolled students from onboarding through course completion, engagement, and placement readiness", "Running Google Ads", "Designing printed flyers"]', 1, 1),
  ('Retention', 'medium', 'Which early warning sign most strongly indicates a student is at risk of dropping out?', '["Completing assignments early", "Missing consecutive live sessions and 10+ days of LMS inactivity", "Asking technical questions in class", "Updating their resume"]', 1, 2),
  ('Onboarding', 'easy', 'What should happen within the first 48 hours of a student enrolling in a program?', '["Wait 3 weeks before contacting them", "Welcome call/message, LMS walkthrough, schedule clarity, and goal check-in", "Send an exit survey", "Delete their profile"]', 1, 1),
  ('CRM & Tracking', 'easy', 'Why must every student follow-up call and action item be logged in the CRM?', '["To slow down the team", "Maintains full interaction history so any team member can follow up seamlessly", "To hide missed calls", "To replace LMS quizzes"]', 1, 1),
  ('Metrics', 'medium', 'What does NPS (Net Promoter Score) measure for a training cohort?', '["Student likelihood to recommend the program to peers", "Server CPU usage", "Total invoice GST", "Number of slides per lecture"]', 0, 2),
  ('Conflict Resolution', 'medium', 'When a frustrated student complains about a delayed doubt resolution, what is the best first step?', '["Argue that they didn''t read the portal", "Acknowledge their frustration empathetically, verify ticket details, and give a clear resolution ETA", "Close the ticket without replying", "Ignore the message"]', 1, 2),
  ('Mentorship', 'easy', 'How can a Student Success Manager boost project submission rates before deadlines?', '["Wait until after the deadline passes", "Send milestone reminders, host check-in clinics, and unblock common issues early", "Reduce grades randomly", "Disable portal access"]', 1, 1),
  ('Progress Tracking', 'medium', 'If 80 students enrolled in a batch and 68 finished all modules, what is the completion rate?', '["68%", "85%", "80%", "75%"]', 1, 2),
  ('Communication', 'easy', 'Which tone works best in student check-in messages?', '["Cold and robotic", "Supportive, clear, action-oriented, and encouraging", "Aggressive and demanding", "Sarcastic"]', 1, 1),
  ('Placement Readiness', 'medium', 'Before referring a student for employer interviews, which milestones should be verified?', '["Resume reviewed, portfolio/projects completed, and mock assessments cleared", "Only their email address", "Only their favorite programming language", "None"]', 0, 2),
  ('Feedback Loops', 'medium', 'When multiple students report confusion on the same course module, what should you do?', '["Blame the students", "Escalate structured feedback to the trainer/curriculum team to improve the module or add a revision session", "Delete negative feedback", "Ignore it"]', 1, 2),
  ('Time Management', 'easy', 'When managing 150 active learners, how should daily follow-up calls be prioritized?', '["Alphabetically every day", "Prioritize at-risk/inactive learners and urgent support tickets first", "Call only top scorers", "Pick randomly"]', 1, 1),
  ('Escalation', 'medium', 'When should a Student Success Manager escalate an issue to Technical Support or Finance?', '["Immediately when it involves LMS login bugs, payment verification errors, or billing refunds outside their permissions", "Never escalate anything", "Only after 30 days", "Before reading the student''s message"]', 0, 2),
  ('LMS Analytics', 'easy', 'Tracking video watch percentage, quiz attempts, and assignment submissions helps identify?', '["Learners needing proactive intervention vs learners ready for advanced tasks", "Office Wi-Fi password", "Razorpay secret keys", "Browser font size"]', 0, 1),
  ('Customer Empathy', 'easy', 'Active listening during a student counseling call involves?', '["Interrupting to finish fast", "Letting the student explain, paraphrasing their concern, and confirming next steps", "Reading unrelated emails while talking", "Saying ''not my problem''"]', 1, 1),
  ('Cohort Engagement', 'medium', 'What is an effective way to build peer accountability in an online cohort?', '["Removing all discussion channels", "Peer study groups, weekly progress shout-outs, and doubt-clearing rooms", "Grading only once at year-end", "Disabling notifications"]', 1, 2),
  ('SLA Management', 'medium', 'What does SLA (Service Level Agreement) mean in student support?', '["Software License Agreement only", "Committed maximum response/resolution time for student queries", "Student Leave Application", "Sales Lead Audit"]', 1, 2),
  ('Documentation', 'easy', 'Creating a clear FAQ / Help Center article for recurring student questions primarily reduces?', '["Student learning", "Repetitive support ticket volume and wait times", "Course completion", "Website speed"]', 1, 1),
  ('Outcome Tracking', 'hard', 'A cohort has 100 enrolled learners, 90 complete training, and 72 get placed. What is the placement rate among completers?', '["72%", "80%", "90%", "65%"]', 1, 3),
  ('Follow-up', 'easy', 'If a student misses a scheduled 1-on-1 mentoring call, what is the best next action?', '["Mark them permanently dropped immediately", "Send a polite follow-up with a link to reschedule and check if they faced any blocker", "Never contact them again", "Charge an extra fee"]', 1, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'student-success-manager'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 9. DIGITAL MARKETING EXECUTIVE (digital-marketing-executive)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('SEO', 'easy', 'What does On-Page SEO focus on?', '["Buying backlinks only", "Optimizing page titles, headings, content quality, URL structure, and internal links", "Configuring DNS servers", "Sending cold SMS"]', 1, 1),
  ('SEO', 'medium', 'Which HTML link tag prevents duplicate-content SEO issues by declaring the authoritative URL?', '["<link rel=\"canonical\">", "<meta name=\"viewport\">", "<script defer>", "<link rel=\"icon\">"]', 0, 2),
  ('SEO', 'medium', 'Which file at a website''s root guides search engine crawlers on which paths may be crawled?', '["robots.txt", "package.json", "tsconfig.json", "styles.css"]', 0, 2),
  ('SEO', 'hard', 'Which three metrics make up Google''s Core Web Vitals?', '["CTR, CPC, ROAS", "LCP (Largest Contentful Paint), INP (Interaction to Next Paint), CLS (Cumulative Layout Shift)", "DA, PA, Bounce Rate", "CPM, CPL, LTV"]', 1, 3),
  ('Google Ads', 'easy', 'In Google Search Ads, which keyword match type triggers ads only for searches with the exact meaning or intent of the keyword?', '["Broad Match", "Exact Match [keyword]", "Display Placement", "Negative Exclusion"]', 1, 1),
  ('Google Ads', 'medium', 'What is Quality Score in Google Ads primarily based on?', '["Company age only", "Expected CTR, ad relevance, and landing page experience", "Number of employees", "Office city"]', 1, 2),
  ('Google Ads', 'medium', 'Why do advertisers add Negative Keywords to a Search campaign?', '["To decrease ad rank", "To stop ads from showing on irrelevant search terms that waste budget", "To block competitors'' websites", "To increase CPC"]', 1, 2),
  ('Meta Ads', 'easy', 'In Meta Ads Manager, what are the 3 hierarchical campaign levels?', '["Page → Post → Comment", "Campaign → Ad Set → Ad", "Pixel → Domain → Invoice", "Keyword → Bid → Extension"]', 1, 1),
  ('Meta Ads', 'medium', 'What is a Lookalike Audience in Meta Ads?', '["Two ads with the same image", "A new audience algorithmically modeled to resemble your best existing customers/leads", "Manual keyword targeting", "A competitor''s ad account"]', 1, 2),
  ('Analytics (GA4)', 'medium', 'In Google Analytics 4 (GA4), what replaces traditional Universal Analytics pageviews/hits?', '["An event-based data model where every interaction is an event", "FTP file transfers", "SQL triggers", "Only bounce rate"]', 0, 2),
  ('UTM Tracking', 'easy', 'Which UTM parameter identifies the specific platform sending traffic, such as google, linkedin, or instagram?', '["utm_source", "utm_term", "utm_content", "utm_medium"]', 0, 1),
  ('Metrics', 'medium', 'If a campaign has 20,000 impressions and 600 clicks, what is the CTR?', '["0.3%", "3.0%", "6.0%", "30%"]', 1, 2),
  ('Metrics', 'medium', 'If you spend ₹15,000 on ads and generate ₹60,000 in course enrollment revenue, what is the ROAS?', '["0.25x", "4.0x (400%)", "15%", "45x"]', 1, 2),
  ('Metrics', 'hard', 'If an ad set spent ₹12,000, got 400 clicks, and generated 30 leads, what is the Cost Per Lead (CPL)?', '["₹30", "₹400", "₹300", "₹250"]', 1, 3),
  ('CRO & Landing Pages', 'easy', 'What does A/B testing a landing page mean?', '["Deleting the page", "Splitting live traffic between two variations (A vs B) to see which converts better", "Changing fonts manually every hour", "Running ads without tracking"]', 1, 1),
  ('Email Marketing', 'medium', 'Which metric best measures whether your email subject line persuaded recipients to open the email?', '["Unsubscribe Rate", "Open Rate", "Domain Authority", "CPC"]', 1, 1),
  ('Social Media', 'easy', 'Which type of content typically earns the highest organic reach and shares on LinkedIn & Instagram?', '["Generic stock quotes with no context", "Actionable carousels, short educational videos/reels, and real student success stories", "Broken links", "All-caps spam comments"]', 1, 1),
  ('Remarketing', 'easy', 'Showing targeted follow-up ads to users who visited the /courses page without submitting an inquiry is called?', '["Cold Calling", "Retargeting / Remarketing", "Keyword Stuffing", "Cloaking"]', 1, 1),
  ('Copywriting', 'easy', 'In the AIDA copywriting framework, what does the "D" stand for?', '["Discount", "Desire", "Design", "Data"]', 1, 1),
  ('SEO Tools', 'easy', 'Which free Google tool lets you inspect indexing status, search queries, and sitemap errors for your own site?', '["Google Search Console", "Google Slides", "Google Maps", "Google Classroom"]', 0, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'digital-marketing-executive'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 10. CONTENT CREATOR & CURRICULUM DESIGNER (content-creator-curriculum-designer)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Curriculum Design', 'easy', 'What is "Backward Design" in curriculum development?', '["Teaching the final exam answers first", "Starting with desired learning outcomes/assessments first, then designing lessons and activities to reach them", "Writing slides in reverse page order", "Skipping prerequisites"]', 1, 1),
  ('Instructional Design', 'medium', 'In Bloom''s Taxonomy, which cognitive level represents the highest-order skill?', '["Remembering", "Understanding", "Creating / Synthesizing", "Memorizing"]', 2, 2),
  ('Instructional Design', 'medium', 'Why should every course module begin with clear Learning Objectives (e.g., "Build a REST API using FastAPI")?', '["To fill extra slide space", "Sets measurable expectations for learners and aligns lectures, labs, and assessments", "To satisfy CSS rules", "To hide module length"]', 1, 2),
  ('Video Scripting', 'easy', 'What is the main purpose of the first 10 seconds ("hook") of an educational training video?', '["Display legal disclaimers only", "Grab learner attention by stating the real-world problem and what they will gain", "Read the table of contents slowly", "Play 60 seconds of silent music"]', 1, 1),
  ('Video Scripting', 'medium', 'What is a "storyboard" or "A/V two-column script" used for in course production?', '["Tracking payroll taxes", "Mapping spoken narration alongside exact visuals, screen demos, and B-roll cues", "Writing SQL schemas", "Compressing MP4 files"]', 1, 2),
  ('Content Writing', 'easy', 'Which writing style makes technical blog posts and lesson notes easiest to scan and understand?', '["Dense 30-line paragraphs", "Clear headings, short paragraphs, bullet points, and concrete examples", "Passive voice everywhere", "Undefined acronyms"]', 1, 1),
  ('Microlearning', 'medium', 'Why is breaking a 2-hour topic into focused 8–12 minute video lessons effective for online learners?', '["Reduces cognitive overload and improves retention & completion rates", "Increases file errors", "Prevents note taking", "Eliminates assessments"]', 0, 2),
  ('Assessments', 'medium', 'When writing multiple-choice questions for a curriculum exam, what makes a good distractor (wrong option)?', '["Obviously silly joke answers", "Plausible misconceptions that test real conceptual understanding", "Always ''All of the above''", "Random unrelated words"]', 1, 2),
  ('Content Strategy', 'easy', 'Before drafting a new course curriculum, what research step ensures industry relevance?', '["Guessing topics blindly", "Reviewing current job descriptions, required tools, and hiring manager skill expectations", "Copying 10-year-old textbooks verbatim", "Ignoring hands-on projects"]', 1, 1),
  ('Editing & Proofing', 'easy', 'What is the difference between proofreading and structural/developmental editing?', '["Structural editing checks flow, clarity, and completeness; proofreading fixes grammar, spelling, and formatting", "There is no difference", "Proofreading happens before writing", "Editing deletes headings"]', 0, 1),
  ('Accessibility', 'easy', 'Why should training videos include accurate captions/subtitles and downloadable PDF notes?', '["Supports accessibility (hearing/bandwidth limits), non-native speakers, and quick revision", "Makes videos heavier", "Only for decoration", "Replaces audio completely"]', 0, 1),
  ('Copyright & Ethics', 'medium', 'When sourcing diagrams or datasets for commercial course materials, what must a creator verify?', '["Only image resolution", "Proper license/usage rights (original creation, licensed stock, or open attribution-compliant license)", "That it looks colorful", "File extension only"]', 1, 2),
  ('Storytelling', 'easy', 'Explaining an abstract concept (like APIs) by comparing it to a restaurant waiter taking orders to a kitchen uses?', '["Jargon stacking", "Analogy / Metaphor", "Clickbait", "Keyword stuffing"]', 1, 1),
  ('Hands-on Labs', 'medium', 'What is "scaffolding" in technical curriculum design?', '["Deleting student hints", "Providing guided examples first, then partial templates, before independent capstone projects", "Giving only final exams", "Skipping foundational topics"]', 1, 2),
  ('SEO Writing', 'medium', 'When writing educational articles for organic search, what should H1, H2, and H3 tags reflect?', '["Random font sizes", "Logical semantic topic hierarchy incorporating natural reader search queries", "Hidden white text", "Only company names"]', 1, 2),
  ('Pacing', 'easy', 'What is the typical speaking pace (words per minute) recommended for clear instructional narration?', '["40–50 WPM", "130–150 WPM", "280–320 WPM", "500 WPM"]', 1, 2),
  ('Revision', 'easy', 'A quick 3-bullet recap at the end of a lesson helps learners through?', '["Spaced consolidation & key takeaway reinforcement", "Increasing video length artificially", "Removing practical exercises", "Resetting progress"]', 0, 1),
  ('Tone & Voice', 'easy', 'For career-focused learners, instructional copy should use?', '["Active, clear, second-person language (\"You will build...\")", "Overly academic legalese", "Vague promises with no steps", "All-caps headings"]', 0, 1),
  ('Capstone Projects', 'hard', 'Why are real-world capstone projects critical at the end of a training track?', '["They produce portfolio artifacts demonstrating applied skills to employers", "They replace all quizzes with zero grading", "They avoid using real tools", "They shorten curriculum design to 0 hours"]', 0, 2),
  ('Curriculum QA', 'medium', 'After a pilot batch finishes a new curriculum, which data points best guide curriculum updates?', '["Module drop-off points, low quiz score topics, and learner feedback comments", "Trainer''s favorite color", "Server uptime only", "Logo size"]', 0, 2)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'content-creator-curriculum-designer'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 11. GRAPHIC DESIGNER (graphic-designer)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Color Models', 'easy', 'Which color model is additive and used for screens, web graphics, and social media posts?', '["CMYK", "RGB", "Pantone Metallic", "Grayscale"]', 1, 1),
  ('Color Models', 'easy', 'Which color model is subtractive and required for offset print flyers and brochures?', '["RGB", "CMYK", "HEX", "HSV"]', 1, 1),
  ('File Formats', 'easy', 'Which format exports lossless graphics with transparent backgrounds for web UI and thumbnails?', '["JPEG", "PNG", "BMP", "TIFF"]', 1, 1),
  ('File Formats', 'easy', 'Which vector format keeps logos razor-sharp at any screen size?', '["JPG", "SVG", "GIF", "BMP"]', 1, 1),
  ('Tools', 'easy', 'Which Adobe tool is best suited for vector logos, icons, and scalable illustrations?', '["Adobe Photoshop", "Adobe Illustrator", "Adobe Premiere Pro", "Adobe Audition"]', 1, 1),
  ('Photoshop', 'medium', 'Why should designers use Layer Masks instead of the Eraser Tool in Photoshop?', '["Layer masks hide pixels non-destructively so edits remain reversible", "Eraser tool exports SVG", "Layer masks double DPI", "Eraser works only on text"]', 0, 2),
  ('Photoshop', 'medium', 'Converting a placed logo layer into a Smart Object in Photoshop allows you to?', '["Scale/transform repeatedly without losing original pixel/vector quality", "Delete the file from disk", "Change CMYK to audio", "Bypass fonts"]', 0, 2),
  ('Figma', 'easy', 'Which Figma feature automatically adjusts spacing and alignment when text or child elements grow?', '["Auto Layout", "Flatten", "Outline Stroke", "Slice Tool"]', 0, 1),
  ('Figma', 'medium', 'What is the benefit of using Design Tokens / Styles and Components in Figma?', '["Global consistency and instant updates across all screens/creatives", "Increases file corruption", "Converts photos to 72 DPI print", "Removes layers"]', 0, 2),
  ('Typography', 'medium', 'Adjusting the spacing between a specific pair of characters (such as "A" and "V") is called?', '["Leading", "Kerning", "Tracking", "Bleed"]', 1, 2),
  ('Typography', 'medium', 'What is "Leading" in typography?', '["Horizontal stretch of letters", "Vertical spacing between baselines of consecutive lines of text", "Font file encryption", "Drop shadow blur"]', 1, 2),
  ('Typography', 'easy', 'Why is pairing more than 2–3 unrelated fonts in a single marketing poster generally avoided?', '["Creates visual clutter and weakens brand hierarchy", "Browsers crash after 3 fonts", "Prints turn black and white", "Canva blocks it"]', 0, 1),
  ('Print Design', 'medium', 'What is "Bleed" in print layout preparation (usually 3mm)?', '["Ink smudging error", "Extra background/artwork extending past the trim edge so no white slivers appear after cutting", "Low resolution warning", "RGB conversion"]', 1, 2),
  ('Print Design', 'easy', 'What minimum image resolution is standard for high-quality print materials?', '["72 PPI", "300 DPI/PPI", "150 DPI for billboards only", "48 PPI"]', 1, 1),
  ('Accessibility', 'medium', 'Under WCAG AA accessibility guidelines, normal body text needs a contrast ratio of at least?', '["1.5:1", "4.5:1", "12:1", "2.0:1"]', 1, 2),
  ('Visual Hierarchy', 'easy', 'How do designers guide a viewer''s eye to the primary headline and CTA first?', '["Making every element the exact same size", "Size contrast, weight, color contrast, and strategic whitespace", "Removing margins completely", "Placing text over busy un-darkened photos"]', 1, 1),
  ('Branding', 'medium', 'What does a Brand Style Guide typically define?', '["Database schemas", "Logo clear space, color codes (HEX/RGB/CMYK), typography rules, and imagery style", "Payroll formulas", "JavaScript loops"]', 1, 2),
  ('Social Creatives', 'easy', 'What is the standard aspect ratio for an Instagram/LinkedIn square feed creative?', '["16:9", "1:1 (e.g., 1080x1080 px)", "9:16", "21:9"]', 1, 1),
  ('Social Creatives', 'easy', 'What is the standard aspect ratio for vertical Reels / Stories / Shorts graphics?', '["1:1", "9:16 (1080x1920 px)", "4:3", "16:9"]', 1, 1),
  ('Canva & Workflow', 'easy', 'When handing off a multi-page brochure or flyer to a commercial printer, which export setting is best?', '["Low-res 72 DPI PNG", "Print PDF (CMYK, 300 DPI, with crop marks and bleed)", "Animated GIF", "Uncompressed BMP"]', 1, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'graphic-designer'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 12. NURSING FACULTY (nursing-faculty)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Vital Signs', 'easy', 'What is the normal adult resting respiratory rate?', '["4–8 breaths/min", "12–20 breaths/min", "28–36 breaths/min", "40–50 breaths/min"]', 1, 1),
  ('Vital Signs', 'easy', 'Normal resting heart rate for a healthy adult is?', '["40–55 bpm", "60–100 bpm", "110–130 bpm", "140–160 bpm"]', 1, 1),
  ('Vital Signs', 'easy', 'What is the normal adult oxygen saturation (SpO2) range on room air?', '["80–85%", "95–100%", "70–75%", "86–89%"]', 1, 1),
  ('Infection Control', 'easy', 'According to WHO, what are the "5 Moments for Hand Hygiene"?', '["Only before lunch and after shift", "Before touching patient, before clean/aseptic procedure, after body fluid exposure, after touching patient, after touching patient surroundings", "Only when gloves tear", "Once per week"]', 1, 2),
  ('BLS / Emergency', 'medium', 'For adult CPR by a single rescuer (AHA BLS), what is the compression-to-ventilation ratio and recommended compression depth?', '["15:2 and 2 cm", "30:2 and at least 5 cm (2 inches)", "5:1 and 1 cm", "50:5 and 10 cm"]', 1, 2),
  ('ICU Care', 'medium', 'In neurological assessment, what is the maximum score on the Glasgow Coma Scale (GCS)?', '["10", "15", "20", "12"]', 1, 2),
  ('ICU Care', 'medium', 'Which patient position reduces ventilator-associated aspiration risk and eases breathing in ICU/dyspnea patients?', '["Trendelenburg", "Semi-Fowler''s / Head of bed elevated 30–45 degrees", "Prone flat", "Sims position"]', 1, 2),
  ('IV Therapy', 'medium', 'Warmth, erythema (redness), tenderness, and a palpable cord along a vein with an IV cannula indicate?', '["Phlebitis", "Hypoglycemia", "Pneumothorax", "Cyanosis"]', 0, 2),
  ('IV Therapy', 'medium', 'Coolness, swelling, and blanching around an IV site due to fluid leaking into surrounding tissue is?', '["Infiltration", "Anaphylaxis", "Polyuria", "Bradycardia"]', 0, 2),
  ('Medication Safety', 'easy', 'Before administering Digoxin to an adult, which assessment must the nurse perform?', '["Check apical pulse for 1 full minute (hold if <60 bpm per protocol)", "Check visual acuity", "Measure height", "Check plantar reflex"]', 0, 2),
  ('Medication Safety', 'hard', 'Which high-alert medication requires careful aPTT monitoring and double-checking dose units to prevent bleeding?', '["Paracetamol", "Heparin", "Vitamin C", "Saline nasal drops"]', 1, 3),
  ('Biomedical Waste', 'medium', 'Under Indian Biomedical Waste Rules, anatomical waste and soiled infectious dressings go into which color-coded bag?', '["Black", "Yellow", "Blue", "White"]', 1, 2),
  ('Biomedical Waste', 'medium', 'Used needles, scalpels, and lancets (sharps) must be discarded in?', '["Red plastic bag", "White translucent puncture-proof, leak-proof container", "Yellow bag", "General municipal bin"]', 1, 2),
  ('Patient Safety', 'medium', 'Which scale assesses a hospitalized patient''s risk of developing pressure injuries (bedsores)?', '["Braden Scale", "Apgar Score", "Snellen Chart", "Richter Scale"]', 0, 2),
  ('Emergency / Triage', 'hard', 'A conscious patient with blood glucose of 48 mg/dL, sweating, and tremors should receive?', '["Subcutaneous regular insulin", "15g fast-acting oral glucose/carbohydrate followed by recheck in 15 mins", "NPO status for 12 hours", "IV potassium"]', 1, 3),
  ('Clinical Handover', 'easy', 'What does SBAR stand for during nurse-to-doctor or shift handover?', '["Situation, Background, Assessment, Recommendation", "Shift, Bed, Age, Record", "Safety, Blood, Airway, Recovery", "Symptoms, Biopsy, Allergy, Report"]', 0, 1),
  ('Nursing Education', 'easy', 'When teaching clinical skills like IV cannulation or sterile dressing to nursing students, which teaching sequence is most effective?', '["Skip demonstration and test directly on ICU patients", "Theory explanation → Skills-lab mannequin demonstration → Supervised return demonstration with feedback", "Only assign textbook reading", "Show a blurry diagram once"]', 1, 1),
  ('Nursing Education', 'medium', 'What is an OSCE in nursing and clinical evaluation?', '["Online Social Care Exam", "Objective Structured Clinical Examination (station-based practical skill assessment)", "Oxygen Saturation Control Equipment", "Oral Sterile Care Exercise"]', 1, 2),
  ('Pharmacology', 'hard', 'A patient receiving IV Vancomycin develops sudden flushing of the face, neck, and upper torso during rapid infusion. What is the immediate nursing action?', '["Increase infusion rate to finish faster", "Stop/slow the infusion immediately, assess vital signs/airway, and notify the physician", "Document and ignore", "Give oral aspirin only"]', 1, 3),
  ('Documentation', 'easy', 'Why must nursing documentation follow factual, objective, and timely charting principles?', '["Ensures continuity of patient care and serves as a legal clinical record", "Fills extra hospital binders", "Replaces physician diagnosis", "For billing discounts"]', 0, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug = 'nursing-faculty'
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 13. BUSINESS DEVELOPMENT & SALES ROLES
--     (business-development-executive, business-development-manager,
--      sales-executive, sales-manager, sales-marketing-executive)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Sales Qualification', 'easy', 'In B2B/B2C sales qualification, what does BANT stand for?', '["Budget, Authority, Need, Timeline", "Brand, Ads, Network, Target", "Buyer, Agent, Notes, Trial", "Billing, Account, Number, Tax"]', 0, 1),
  ('CRM Pipeline', 'easy', 'Why is updating lead stages and call notes in the CRM immediately after every call critical?', '["Slows down sales velocity", "Prevents missed follow-ups, preserves context across handovers, and enables accurate revenue forecasting", "Deletes cold leads automatically", "Replaces product demos"]', 1, 1),
  ('Consultative Selling', 'easy', 'What should a sales executive do FIRST on a discovery call before pitching pricing?', '["Read the price sheet immediately", "Ask open-ended questions to uncover the prospect''s goals, pain points, and urgency", "Talk nonstop for 15 minutes", "Offer a 50% discount upfront"]', 1, 1),
  ('Objection Handling', 'medium', 'When a prospect says "I need to think about it", what is the best consultative response?', '["Hang up immediately", "Acknowledge politely and uncover the real concern (budget, curriculum fit, timing) with a specific follow-up slot", "Send 20 spam texts", "Argue that waiting is foolish"]', 1, 2),
  ('Value Proposition', 'easy', 'What is the difference between a product feature and a customer benefit?', '["Feature is what the product has; benefit is the measurable outcome/value it delivers to the customer", "There is no difference", "Benefits are only discounts", "Features are secret"]', 0, 1),
  ('Sales Metrics', 'medium', 'If you have 250 leads, book 100 demos, and close 20 deals, what is your demo-to-close conversion rate?', '["8%", "20%", "40%", "12%"]', 1, 2),
  ('Sales Metrics', 'medium', 'What does CAC (Customer Acquisition Cost) measure?', '["Total sales & marketing cost divided by number of new customers acquired", "Total office electricity bill", "Gross revenue before expenses", "Average employee salary"]', 0, 2),
  ('Unit Economics', 'hard', 'If Customer Lifetime Value (LTV) is ₹45,000 and CAC is ₹9,000, what is the LTV:CAC ratio?', '["1:5", "5:1 (healthy unit economics)", "3:1", "0.2:1"]', 1, 3),
  ('B2B Partnerships', 'medium', 'When pitching a college Placement Officer (TPO) for campus training/placements, what resonates most?', '["Irrelevant company history only", "Demonstrating student placement outcomes, structured skill readiness, and hassle-free recruitment coordination", "Demanding immediate payment without a proposal", "Skipping discovery"]', 1, 2),
  ('Cold Outreach', 'easy', 'What makes a cold call or LinkedIn outreach message get higher response rates?', '["Generic 500-word copy-paste essay", "Personalized relevance to their role/goal, concise value, and a low-friction next step", "All-caps subject line", "Attaching 10MB files"]', 1, 1),
  ('Pipeline Management', 'medium', 'In a sales pipeline, which deals belong in "Negotiation / Closing" rather than "Lead"?', '["Uncontacted phone numbers", "Qualified prospects who completed demo/evaluation and are reviewing commercial terms", "Unsubscribed emails", "Lost deals from last year"]', 1, 2),
  ('Sales & Marketing Alignment', 'medium', 'What is an MQL (Marketing Qualified Lead) vs an SQL (Sales Qualified Lead)?', '["MQL showed marketing engagement; SQL was vetted by sales as meeting buying criteria and intent", "SQL is an email database", "MQL means closed-won", "There is no difference"]', 0, 2),
  ('Negotiation', 'medium', 'If a B2B client asks for a price discount, what is a smart negotiation habit?', '["Drop price by 40% immediately", "Explore value-adds or trade-offs (e.g., annual commitment, faster payment, multi-seat volume) rather than cutting price unconditionally", "Say no rudely", "Stop replying"]', 1, 2),
  ('Leadership & Coaching', 'hard', 'A sales rep makes 80 calls/day and books many demos, yet closes very few enrollments. Where should the Sales Manager coach?', '["Cold dialing speed", "Needs discovery depth, ROI framing, objection handling, and closing next steps", "Changing CRM colors", "Stopping lead generation"]', 1, 3),
  ('Revenue Management', 'easy', 'If your monthly target is ₹5,00,000 at an average deal size of ₹25,000, how many deals must you close?', '["10 deals", "20 deals", "25 deals", "50 deals"]', 1, 1),
  ('Active Listening', 'easy', 'Why is summarizing the buyer''s requirements back to them before proposing a solution effective?', '["Wastes 10 minutes", "Builds trust by proving you understood their exact problem and prevents mismatched proposals", "Avoids answering questions", "Forces a rush"]', 1, 1),
  ('Follow-up Cadence', 'medium', 'If a warm prospect stops responding after a proposal, what is best practice?', '["Send 10 angry messages in 1 hour", "Follow up politely across structured touchpoints adding helpful value (case study/FAQ) before closing the loop", "Delete their CRM record immediately", "Never follow up after 1 try"]', 1, 2),
  ('Territory & P&L', 'hard', 'Why must a Sales Manager monitor both gross revenue AND discount/refund rates?', '["Heavy discounting or mismatched promises inflate top-line bookings while hurting profit margins and retention", "Refunds increase net profit", "Discounts have zero impact on P&L", "Only call count matters"]', 0, 3),
  ('Channel Marketing', 'easy', 'Combining digital lead generation with fast inside-sales calling within 5–15 minutes of form submission improves?', '["Server CPU load", "Lead contact rate and conversion rate dramatically (speed-to-lead)", "Bounce rate", "Unsubscribes"]', 1, 1),
  ('Ethics in Sales', 'easy', 'What happens when a salesperson makes unrealistic placement or salary guarantees just to close an enrollment?', '["High refunds, complaints, and damaged brand trust", "Long-term customer loyalty", "Zero churn", "Higher NPS"]', 0, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug IN (
  'business-development-executive',
  'business-development-manager',
  'sales-executive',
  'sales-manager',
  'sales-marketing-executive'
)
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);

-- ------------------------------------------------------------------------------
-- 14. ACADEMIC & CAREER COUNSELING ROLES
--     (academic-counselor, career-counsellor)
-- ------------------------------------------------------------------------------
INSERT INTO public.career_mcq_bank (career_role_id, category, topic, difficulty, question_text, options, correct_option_index, points)
SELECT r.id, r.category, v.topic, v.difficulty, v.question_text, v.options::jsonb, v.correct_idx, v.points
FROM public.career_roles r
CROSS JOIN (VALUES
  ('Student Counseling', 'easy', 'What is the primary goal of an Academic / Career Counselor during a student inquiry call?', '["Pushing the most expensive course regardless of fit", "Understanding the learner''s educational background, strengths, and career goal to recommend the right-fit track", "Skipping questions to end fast", "Reading only legal terms"]', 1, 1),
  ('Aptitude Assessment', 'easy', 'A B.Com graduate with strong communication skills who dislikes programming asks for career options. Which domain fits best initially?', '["Embedded Firmware C++", "HR, Digital Marketing, Business Analytics, or Sales/CRM", "Kernel Driver Engineering", "ICU Critical Care Nursing"]', 1, 1),
  ('Career Mapping', 'medium', 'When a final-year CSE student wants to become a Data Scientist, which foundational skill progression makes the most sense?', '["Photoshop → Google Ads → Payroll", "Python & SQL → Statistics & Pandas/NumPy → Machine Learning & Projects", "Clinical Triage → ICU Care", "Print Bleed → Figma"]', 1, 2),
  ('Objection Handling', 'medium', 'When a prospective student worries "I am from a non-IT background, can I learn tech or analytics?", how should a counselor respond?', '["Say non-IT students can never succeed", "Explain structured beginner-to-advanced pacing, foundational bridge modules, mentorship, and realistic effort needed", "Promise a ₹20 LPA job with zero effort", "Ignore their question"]', 1, 2),
  ('Fee Concerns', 'medium', 'If a student finds the course fee challenging, what is an ethical and helpful counseling step?', '["Pressure them to borrow money immediately", "Clarify curriculum ROI, share transparent installment/EMI or scholarship options if available, and allow informed decision-making", "Offer fake unauthorized discounts", "End the call abruptly"]', 1, 2),
  ('Active Listening', 'easy', 'Asking "What motivated you to explore a career switch right now?" is an example of?', '["Closed yes/no interrogation", "Open-ended discovery question", "Price negotiation", "Cold rejection"]', 1, 1),
  ('CRM Management', 'easy', 'Why should counselors schedule exact callback dates/times in the CRM when a student asks to call back after exams?', '["So the call happens on time with full context instead of being forgotten", "To delete the student''s record", "To send spam hourly", "To avoid taking notes"]', 0, 1),
  ('Communication', 'easy', 'Which quality builds the highest trust with parents and students during career counseling?', '["Transparency about curriculum, duration, effort required, and realistic outcomes", "Exaggerated overnight guarantees", "Technical jargon with no explanation", "Interrupting concerns"]', 0, 1),
  ('Aptitude Mapping', 'medium', 'A creative student passionate about branding, layout, and visual storytelling is best guided toward?', '["Graphic Design & UI/UX", "Embedded C++", "Tax Auditing", "ICU Nursing"]', 0, 2),
  ('Mentoring', 'medium', 'What is a SMART career goal for a fresher?', '["''Get rich someday''", "''Complete Java Full Stack + 2 deployed projects and apply to 30 roles within 4 months''", "''Learn everything randomly''", "''Avoid interviews''"]', 1, 2),
  ('Follow-up', 'easy', 'After a 20-minute counseling session, sending a concise WhatsApp/email summary containing syllabus link, batch dates, and next steps helps?', '["Confuse the student", "Reinforce clarity and improve enrollment conversion respectfully", "Hide program fees", "Replace the website"]', 1, 1),
  ('Conversion Metrics', 'medium', 'If a counselor speaks to 60 qualified student leads and completes 12 enrollments, what is their call-to-enrollment rate?', '["12%", "20%", "50%", "5%"]', 1, 2),
  ('Parent Counseling', 'medium', 'When parents join a counseling call with concerns about placement support, how should you address them?', '["Tell parents not to interfere", "Explain the structured skill assessment, mock interviews, resume building, and partner placement process transparently", "Guarantee 100% placement regardless of attendance", "End the call"]', 1, 2),
  ('Inbound Inquiries', 'easy', 'Why is calling an inbound website inquiry quickly (within 10–15 minutes) important?', '["The student''s interest is highest right after submitting the form", "To wake them up at midnight", "To bypass CRM logging", "It lowers call quality"]', 0, 1),
  ('Ethics', 'easy', 'Advising a student NOT to join a mismatching advanced course until they build prerequisites demonstrates?', '["Poor sales skill", "Ethical, student-first counseling that protects completion and brand reputation", "Laziness", "Data entry error"]', 1, 1),
  ('Skill Gap Analysis', 'medium', 'Before recommending an upskilling path to a working professional with 2 years of manual testing experience, what should you explore first?', '["Their target role (e.g., Automation QA vs Full Stack Dev), coding comfort, and weekly study hours", "Only their shoe size", "Skipping their work history", "Only suggesting Graphic Design"]', 0, 2),
  ('Presentation', 'easy', 'When explaining career tracks on a video counseling call, using visual roadmaps and sample project outcomes helps?', '["Make complex learning paths concrete and easy to understand", "Hide duration details", "Slow down audio", "Replace registration"]', 0, 1),
  ('Time Management', 'medium', 'How should a counselor balance new inbound leads with pending follow-ups?', '["Ignore follow-ups forever", "Respond fast to hot inbound leads while blocking dedicated daily slots for scheduled CRM follow-ups", "Call old lost leads only", "Never log outcomes"]', 1, 2),
  ('Retention Impact', 'hard', 'Why does accurate upfront career counseling directly lower student drop-outs later?', '["Students enrolled in right-fit programs with clear expectations stay motivated and complete assessments", "Students forget their passwords", "It hides assignments", "It shortens videos"]', 0, 2),
  ('Industry Awareness', 'easy', 'Why should a Career Counselor stay updated on hiring trends across IT, AI, Data, HR, Marketing, and Healthcare?', '["To give accurate, current guidance aligned with real employer demand", "To write compiler code", "To design logos", "To edit DNS records"]', 0, 1)
) AS v(topic, difficulty, question_text, options, correct_idx, points)
WHERE r.slug IN ('academic-counselor', 'career-counsellor')
  AND NOT EXISTS (SELECT 1 FROM public.career_mcq_bank m WHERE m.career_role_id = r.id);
