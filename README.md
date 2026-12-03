# AggieRoute for Streamlit

AggieRoute is a campus-commute demo for North Carolina A&T. It estimates a leave-by time from the drive, parking search, walk, and arrival buffer. Compare demo lots eligible for your permit and use the Feedback tab to log a completed trip.

## Deploy on Streamlit Community Cloud

1. Commit these files to a GitHub repository with `app.py` and `requirements.txt` at the repository root.
2. In Streamlit Community Cloud, select **Create app** and choose that repository and branch.
3. Set **Main file path** to `app.py`. Streamlit installs the packages from `requirements.txt`. Select Python 3.12 in **Advanced settings** if you want to match the tested runtime.
4. Deploy the app.

## Run locally

Using Python 3.12, install the dependencies and run the app:

```sh
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

## Try the demo

- On **Planner**, choose a starting area or enter your own drive estimate, then select a building, class day and time, permit, and arrival buffer. Submit the trip to compare plans and see a schematic walking route.
- Select **Start this trip** to keep it in the current session. Open **Feedback** after the selected class has started, or choose **Try a sample trip** to test immediately.
- Use **Download feedback JSON** to keep a copy of your submitted feedback before closing the session.

Times are in US Eastern time. The planner uses sample drive times, fictional parking zones and permit rules, and a schematic map. Predictions are rules-based and carry low confidence. The app accepts broad starting areas and manual drive estimates. Feedback lives in the current Streamlit session, with an optional JSON export. The app does not require API keys or a database.
