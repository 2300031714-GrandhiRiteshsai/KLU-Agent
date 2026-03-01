import os
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_text_splitters import CharacterTextSplitter
from langchain_core.documents import Document
from transformers import pipeline

PERSIST_DIR = "chroma_db"
DATA_FILE = "data/klu_info.txt"

# 🔹 Embedding Model
embedding_model = HuggingFaceEmbeddings(
    model_name="all-MiniLM-L6-v2"
)

# 🔹 FLAN-T5 Model
generator = pipeline(
    "text-generation",
    model="google/flan-t5-base"
)

def initialize_vectorstore():

    if os.path.exists(PERSIST_DIR):
        return Chroma(
            persist_directory=PERSIST_DIR,
            embedding_function=embedding_model
        )

    with open(DATA_FILE, "r", encoding="utf-8") as f:
        raw_text = f.read()

    docs = [Document(page_content=raw_text)]

    vectorstore = Chroma.from_documents(
        docs,
        embedding_model,
        persist_directory=PERSIST_DIR
    )

    return vectorstore


vector_db = initialize_vectorstore()
retriever = vector_db.as_retriever(search_kwargs={"k": 5})

def ask_rag(question: str):

    docs = retriever.invoke(question)

    if not docs:
        return "I do not have information about that."

    context = "\n".join([doc.page_content for doc in docs])

    # 🔹 If question is about courses → extract full list manually
    if "course" in question.lower():
        lines = context.split("\n")
        course_lines = [line.strip() for line in lines if line.strip().startswith("-")]
        if course_lines:
            return "KLU offers the following programs:\n" + "\n".join(course_lines)

    # 🔹 If question is about placements
    if "placement" in question.lower():
        for line in context.split("\n"):
            if "placement" in line.lower() or "companies" in line.lower():
                return line

    # 🔹 Otherwise use LLM
    prompt = f"""
You are a helpful university assistant.
Answer clearly using the context below.

Context:
{context}

Question:
{question}
"""

    response = generator(prompt, max_new_tokens=200)

    return response[0]["generated_text"].strip()