import os
import numpy as np
import tensorflow as tf
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from tensorflow.keras.models import load_model
from PIL import Image

app = Flask(__name__)
CORS(app)

# Configuration
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, 'model', 'brain_tumor_model.h5')
FRONTEND_DIR = os.path.join(BASE_DIR, '..', 'frontend')
FRONTEND_DIR = os.path.abspath(FRONTEND_DIR)

print(f"DEBUG: BASE_DIR: {BASE_DIR}")
print(f"DEBUG: FRONTEND_DIR: {FRONTEND_DIR}")
print(f"DEBUG: MODEL_PATH: {MODEL_PATH}")

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

# ✅ FIXED ORDER (important for frontend)
CLASS_NAMES = [
    'Glioma Tumor',
    'Meningioma Tumor',
    'Pituitary Tumor',
    'No Tumor'
]

# Global model variable
model = None

def load_brain_tumor_model():
    global model
    try:
        if os.path.exists(MODEL_PATH):
            print(f"Loading model from {MODEL_PATH}...")
            model = load_model(MODEL_PATH)
            print("Model loaded successfully.")
        else:
            print(f"Model not found at {MODEL_PATH}.")
            model = None
    except Exception as e:
        print(f"Error loading model: {e}")
        model = None

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def preprocess_image(image, target_size=(224, 224)):
    if image.mode != "RGB":
        image = image.convert("RGB")
    image = image.resize(target_size)
    image_array = np.array(image)
    image_array = image_array / 255.0
    image_array = np.expand_dims(image_array, axis=0)
    return image_array

@app.route('/')
def home():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory(FRONTEND_DIR, path)

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy", "model_loaded": model is not None})

@app.route('/predict', methods=['POST'])
def predict():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if file and allowed_file(file.filename):
        try:
            if model is None:
                load_brain_tumor_model()
                if model is None:
                    return jsonify({'error': 'Model not loaded'}), 500

            image = Image.open(file.stream)
            processed_image = preprocess_image(image)
            
            prediction = model.predict(processed_image)
            confidence = float(np.max(prediction))
            class_idx = np.argmax(prediction)
            predicted_class = CLASS_NAMES[class_idx]

            # ✅ FIXED class map (only once, correct order)
            class_map = {
                'Glioma Tumor': 'glioma',
                'Meningioma Tumor': 'meningioma',
                'Pituitary Tumor': 'pituitary',
                'No Tumor': 'no_tumor'
            }

            result = {
                'class': class_map[predicted_class],
                'confidence': confidence,
                'probabilities': prediction[0].tolist()
            }

            return jsonify(result)

        except Exception as e:
            return jsonify({'error': str(e)}), 500

    else:
        return jsonify({'error': 'Invalid file type'}), 400


if __name__ == '__main__':
    load_brain_tumor_model()
    app.run(debug=True, port=5500)