# NeuroScan - Brain Tumor Detection Web Application

A complete end-to-end deep learning web application for detecting brain tumors from MRI scans. This project uses a Convolutional Neural Network (CNN) built with TensorFlow/Keras and acts as a diagnostic tool with a modern web interface.

## 🚀 Features

- **Multi-Class Classification**: Detects Glioma, Meningioma, Pituitary tumors, or No Tumor.
- **Deep Learning Model**: Custom CNN architecture trained on MRI datasets.
- **Modern UI**: Built with Tailwind CSS for a responsive, dark-mode medical aesthetic.
- **Real-time Inference**: Instant prediction with confidence scores.
- **REST API**: Flask backend serving predictions.

## 📂 Project Structure

```
brain-tumor-detection/
├── backend/
│   ├── app.py              # Flask API server
│   ├── model/              # Saved model (.h5) directory
│   ├── requirements.txt    # Python dependencies
├── frontend/
│   ├── index.html          # Main user interface
│   ├── script.js           # Frontend logic
├── training/
│   ├── train_model.py      # Script to train CNN model
└── README.md
```

## 🛠️ Setup Instructions

### Prerequisites
- Python 3.8+
- Node.js (optional, only if you want to serve frontend via a server, otherwise opening index.html works)

### 1. Install Dependencies

Open a terminal in the `brain-tumor-detection` directory:

```bash
cd backend
pip install -r requirements.txt
```

### 2. Train the Model

Before running the application, you need to train the model on your dataset.
Ensure your dataset is located at `../../dataset` (relative to the training script) or update `DATASET_PATH` in `training/train_model.py`.

Dataset structure expected:
```
dataset/
    Training/
        glioma_tumor/
        meningioma_tumor/
        no_tumor/
        pituitary_tumor/
```

Run the training script:

```bash
cd ../training
python train_model.py
```
*This will train the model and save it to `backend/model/brain_tumor_model.h5`.*

### 3. Run the Backend

Start the Flask server:

```bash
cd ../backend
python app.py
```
The server will start at `http://localhost:5000`.

### 4. Run the Frontend

Simply open `frontend/index.html` in your web browser. 
For a better experience (to avoid CORS issues with local files), you can serve it:

```bash
cd ../frontend
npx serve .
# OR python -m http.server 8000
```

## 🔍 API Usage

**Endpoint**: `POST /predict`

**Request**: `multipart/form-data` with key `file` (image).

**Response**:
```json
{
  "prediction": "Meningioma Tumor",
  "confidence": 98.5,
  "probabilities": {
      "Glioma Tumor": 1.2,
      "Meningioma Tumor": 98.5,
      ...
  }
}
```

## 🧠 Model Details

The model uses a Sequential CNN architecture:
- 3 Convolutional blocks (Conv2D + MaxPooling)
- Flatten & Dense layers
- Dropout for regularization
- Softmax output for 4-class classification

## 🛡️ Disclaimer

This application is for educational and research purposes only. It is not intended for clinical diagnosis.
