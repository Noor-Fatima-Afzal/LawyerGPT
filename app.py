import os
from flask import Flask, request, jsonify
from langchain.document_loaders import PyPDFLoader, TextLoader
from langchain.vectorstores import FAISS
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.memory import ConversationBufferMemory
from langchain.chains import ConversationalRetrievalChain
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain.chains import create_history_aware_retriever, create_retrieval_chain
from langchain.chains.combine_documents import create_stuff_documents_chain
from langchain_community.chat_message_histories import ChatMessageHistory
from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.runnables.history import RunnableWithMessageHistory
from flask_cors import CORS
from flask import make_response
from flask import send_file, abort
from flask_pymongo import PyMongo
from flask_bcrypt import Bcrypt

allowed_origins = [
    "http://localhost:3000",
    "http://localhost"
]

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000", "http://127.0.0.1:5001"], supports_credentials=True)

print("________________")

@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response

# MongoDB Configuration
app.config["MONGO_URI"] = "mongodb://localhost:27017/chatbot"
mongo = PyMongo(app)
bcrypt = Bcrypt(app)

# Access the "Lawyer" collection
lawyer_collection = mongo.db.lawyers

@app.route('/signup', methods=['POST'])
def signup():
    data = request.json
    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    category = data.get("category")
    role = data.get("role")

    if lawyer_collection.find_one({"email": email}):
        return jsonify({"message": "User already exists"}), 400

    hashed_password = bcrypt.generate_password_hash(password).decode('utf-8')

    inserted = lawyer_collection.insert_one({
        "name": name,
        "email": email,
        "password": hashed_password,
        "category": category,
        "role": role
    })

    print(f"Inserted ID: {inserted.inserted_id}")  # Debugging

    return jsonify({"success": True, "message": "Signup successful"}), 201


@app.route('/login', methods=['POST'])
def login():
    print("Request Content-Type:", request.content_type)  # Debugging
    data = request.json

    if not data:
        return jsonify({"error": "Invalid request format. Expected JSON."}), 400

    email = data.get("email")
    password = data.get("password")

    user = lawyer_collection.find_one({"email": email})

    if user and bcrypt.check_password_hash(user["password"], password):
        return jsonify({
            "message": "Login successful",
            "user_id": str(user["_id"]),
            "name": user["name"],
            "category": user["category"],
            "role": user.get("role", "User")
        }), 200

    return jsonify({"message": "Invalid email or password"}), 401

from bson import ObjectId

@app.route('/profile', methods=['GET'])
def profile():
    user_id = request.args.get("user_id")  # Fetch user_id from query params

    if not user_id:
        return jsonify({"error": "User ID is required"}), 400

    try:
        user = lawyer_collection.find_one({"_id": ObjectId(user_id)}, {"password": 0})  # Exclude password field

        if not user:
            return jsonify({"error": "User not found"}), 404

        user["_id"] = str(user["_id"])  # Convert ObjectId to string for frontend compatibility

        return jsonify({"success": True, "user": user}), 200

    except Exception as e:
        return jsonify({"error": f"An error occurred: {str(e)}"}), 500


# Set API Key for Groq LLM
# GROQ_API_KEY = ""
GROQ_API_KEY = ""

# Base directory containing categorized law books
LIBRARY_PATH = r"C:\Users\USER\OneDrive\Desktop\lawyer\library"

# Define embedding model
EMBEDDING_MODEL = "all-MiniLM-L6-v2"
embeddings = HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL, model_kwargs={'device': 'cpu'})

store = {}

# Load books from a category
def load_category_books(category):
    category_path = os.path.join(LIBRARY_PATH, category)
    documents = []
    if not os.path.exists(category_path):
        return None, f"❌ Category '{category}' not found."
    
    for file in os.listdir(category_path):
        file_path = os.path.join(category_path, file)
        if file.endswith(".pdf"):
            loader = PyPDFLoader(file_path)
        elif file.endswith(".txt"):
            loader = TextLoader(file_path)
        else:
            continue
        
        try:
            doc_list = loader.load()
            if doc_list:
                documents.extend(doc_list)
        except Exception as e:
            print(f"⚠️ Error loading file {file_path}: {e}")
    
    if not documents:
        return None, "⚠️ No valid documents found for this category."
    return documents, None

# Create FAISS vector store
def create_vector_store(documents):
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
    chunks = text_splitter.split_documents(documents)
    return FAISS.from_documents(chunks, embeddings)

# Update category retriever
def update_category(new_category):
    documents, error = load_category_books(new_category)
    if error:
        return None
    vectorstore = create_vector_store(documents[:10])
    return vectorstore.as_retriever(search_type="similarity", search_kwargs={"k": 3})

# Define RAG Prompt Template
system_prompt = (
    "You are an AI legal assistant. Use the retrieved context to answer legal questions. "
    "If no relevant documents are found, inform the user clearly."
    "\n\n"
    "{context}"
    "\n\n"
    "Question: {input}\n"
    "Answer: "
)

qa_prompt = ChatPromptTemplate.from_messages([
    ("system", system_prompt),
    MessagesPlaceholder("chat_history"),
    ("human", "{input}"),
])

llm = ChatGroq(groq_api_key=GROQ_API_KEY, model="llama-3.3-70b-versatile")

def get_session_history(session_id: str) -> BaseChatMessageHistory:
    if session_id not in store:
        store[session_id] = ChatMessageHistory()
    return store[session_id]

# Query law category
def query_law_category(category, query):
    retriever = update_category(category)
    if not retriever:
        return {"response": "❌ Unable to retrieve documents for this category.", "references": []}
    
    history_aware_retriever = create_history_aware_retriever(llm, retriever, qa_prompt)
    question_answer_chain = create_stuff_documents_chain(llm, qa_prompt)
    rag_chain = create_retrieval_chain(history_aware_retriever, question_answer_chain)
    
    conversational_rag_chain = RunnableWithMessageHistory(
        rag_chain, get_session_history,
        input_messages_key="input",
        history_messages_key="chat_history",
        output_messages_key="answer"
    )
    
    retrieved_docs = retriever.get_relevant_documents(query)
    references = [
        {"book": os.path.basename(doc.metadata['source']), "page": doc.metadata.get("page", "N/A")}
        for doc in retrieved_docs
    ]
    
    session_id = '123'
    result = conversational_rag_chain.invoke(
        {"input": query, "context": retrieved_docs},
        config={"configurable": {"session_id": session_id}}
    )
    
    return {"response": result["answer"], "references": references}

# @app.route("/query", methods=["POST"])
# def chat_query():
#     data = request.json
#     category = data.get("category")
#     query = data.get("query")
#     if not category or not query:
#         return jsonify({"error": "Missing category or query"}), 400
    
#     result = query_law_category(category, query)
#     return jsonify(result)
@app.route("/query", methods=["POST", "OPTIONS"])
def chat_query():
    # Flask will now automatically answer OPTIONS with a 200
    # and your @after_request will attach the CORS headers.
    if request.method == "OPTIONS":
        return "", 204
    data = request.json
    category = data.get("category")
    query    = data.get("query")
    if not category or not query:
        return jsonify({"error": "Missing category or query"}), 400

    # 1. Load & index
    retriever = update_category(category)
    if retriever is None:
        return jsonify({"response": "❌ Unable to retrieve docs"}), 500

    # 2. Build chains per-request
    history_aware_retriever = create_history_aware_retriever(llm, retriever, qa_prompt)
    question_answer_chain  = create_stuff_documents_chain(llm, qa_prompt)
    rag_chain              = create_retrieval_chain(history_aware_retriever, question_answer_chain)

    conversational_rag = RunnableWithMessageHistory(
        rag_chain,
        get_session_history,
        input_messages_key="input",
        history_messages_key="chat_history",
        output_messages_key="answer"
    )

    # 3. Run
    result = conversational_rag.invoke(
        {"input": query, "context": retriever.get_relevant_documents(query)},
        config={"configurable": {"session_id": "123"}}
    )

    # 4. Package & return
    refs = [
        {"book": os.path.basename(doc.metadata["source"]), "page": doc.metadata.get("page","N/A")}
        for doc in result.get("context", [])
    ]
    return jsonify({"response": result["answer"], "references": refs})



def get_categories():
    try:
        categories = [
            folder for folder in os.listdir(LIBRARY_PATH) 
            if os.path.isdir(os.path.join(LIBRARY_PATH, folder))
        ]
        return categories
    except Exception as e:
        return str(e)


from flask import jsonify

@app.route("/categories", methods=["GET"]) 
def list_categories():
    categories = get_categories()
    
    if not isinstance(categories, list):
        return jsonify({"error": "Invalid data format"}), 500
    
    response = jsonify({"categories": categories})
    response.headers["Content-Type"] = "application/json"  # Ensure JSON response
    return response


def get_books_in_category(category):
    """Returns a list of books (PDFs & TXT) in the given category."""
    try:
        category_path = os.path.join(LIBRARY_PATH, category)

        if not os.path.exists(category_path) or not os.path.isdir(category_path):
            return None, f"❌ Category '{category}' not found."

        books = [
            file for file in os.listdir(category_path)
            if file.endswith(".pdf") or file.endswith(".txt")
        ]

        if not books:
            return None, "⚠️ No books found in this category."

        return books, None
    except Exception as e:
        return None, str(e)

@app.route("/books", methods=["GET"])
def get_books():
    """Lists available books in a given category."""
    category = request.args.get("category")

    if not category:
        return jsonify({"error": "Missing category"}), 400

    # Normalize path & prevent directory traversal
    category_path = os.path.normpath(os.path.join(LIBRARY_PATH, category))
    if not category_path.startswith(os.path.normpath(LIBRARY_PATH)):
        return jsonify({"error": "Invalid category path"}), 403

    books, error = get_books_in_category(category)
    
    if error:
        return jsonify({"error": error}), 404
    
    return jsonify({"books": books}), 200

from flask import send_from_directory

@app.route("/book", methods=["GET"])
def get_book():
    category = request.args.get("category")
    book = request.args.get("book")

    if not category or not book:
        return jsonify({"error": "Missing category or book name"}), 400

    category_path = os.path.join(LIBRARY_PATH, category)
    book_path = os.path.join(category_path, book)

    # Ensure the book is within the allowed library path
    if not os.path.normpath(book_path).startswith(os.path.normpath(LIBRARY_PATH)):
        return jsonify({"error": "Invalid book path"}), 403

    if not os.path.exists(book_path):
        return jsonify({"error": "Book not found"}), 404

    return send_from_directory(category_path, book, as_attachment=True)


@app.route("/history", methods=["GET"])
def get_chat_history():
    session_id = request.args.get("session_id")
    if not session_id:
        return jsonify({"error": "Missing session_id"}), 400

    history = get_session_history(session_id)
    messages = [{"role": msg.type, "content": msg.content} for msg in history.messages]
    print(messages)

    return jsonify({"history": messages})


if __name__ == "__main__":
    app.run(debug=True, port=5002)

## If the role is user, he must select a category, and will be able to access only that category
## But if the role is admin, he may or may not select a category, 
## if he select a category, he will be able to access only that category, 
## but if he dont select a category, he can switch between categories after being 

# you can use this for role authentication 

# def role_required(*allowed_roles):
#     def decorator(f):
#         @wraps(f)
#         @jwt_required()
#         def wrapper(*args, **kwargs):
#             claims = get_jwt()
#             print(f"Claims: {claims}")  # Debugging: Print claims
#             user_role = claims.get('role', 'user')  # Default to 'user' if not found
#             if user_role not in allowed_roles:
#                 return jsonify({"message": f"Access forbidden: Requires one of the roles {allowed_roles}"}), 403
#             return f(*args, **kwargs)
#         return wrapper
#     return decorator